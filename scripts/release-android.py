#!/usr/bin/env python3
import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
CONFIG = ROOT / 'android' / 'signing.local.json'


def run(arguments, environment=None, capture=False, directory=ROOT):
    return subprocess.run(arguments, cwd=directory, env=environment, check=True,
                          text=True, stdout=subprocess.PIPE if capture else None)


def proxy_settings():
    configured = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy') or os.environ.get('HTTP_PROXY') or os.environ.get('http_proxy')
    if configured:
        match = re.fullmatch(r'(?:https?://)?([^:]+):(\d+)', configured)
        if match:
            return match.groups()
    if sys.platform == 'darwin' and shutil.which('scutil'):
        output = run(['scutil', '--proxy'], capture=True).stdout
        enabled = re.search(r'HTTPSEnable\s*:\s*1', output)
        host = re.search(r'HTTPSProxy\s*:\s*([^\s]+)', output)
        port = re.search(r'HTTPSPort\s*:\s*(\d+)', output)
        if enabled and host and port:
            return host.group(1), port.group(1)
    return None


def password(prompt, confirm=False):
    value = getpass.getpass(prompt)
    if len(value) < 8:
        raise ValueError('密码至少 8 位。')
    if confirm and value != getpass.getpass('再输入一次确认：'):
        raise ValueError('两次密码不同，请重新运行。')
    return value


def certificate_digest(keystore, alias, environment):
    result = run(['keytool', '-exportcert', '-rfc', '-keystore', str(keystore),
                  '-alias', alias, '-storepass:env', 'SHINIAN_STORE_PASSWORD'], environment, True)
    import base64
    encoded = re.search(r'-----BEGIN CERTIFICATE-----(.*?)-----END CERTIFICATE-----', result.stdout, re.S)
    if not encoded:
        raise ValueError('未能读取签名证书。')
    return hashlib.sha256(base64.b64decode(encoded.group(1))).hexdigest()


def main():
    if not sys.stdin.isatty():
        raise ValueError('请在自己的终端运行此脚本，密码由你输入且不会显示。')
    for binary in ['java', 'keytool', 'npm']:
        if not shutil.which(binary):
            raise ValueError(f'找不到 {binary}，请安装 Node.js 24 / Java 21 后重试。')
    print('密码仅用于本次构建，不写入配置文件，不会进入 Git。')
    print('请使用密码管理器保存密码，并将密钥文件备份到另一处安全位置。')
    if CONFIG.exists():
        configuration = json.loads(CONFIG.read_text())
        keystore = Path(configuration['storeFile']).expanduser().resolve()
        alias = configuration['keyAlias']
        if not keystore.is_file():
            raise ValueError(f'原密钥文件不存在：{keystore}。请恢复原密钥，不能生成新密钥替代。')
        signing_password = password('请输入已有正式密钥密码：')
    else:
        default = Path.home() / 'Library/Application Support/Shinian/signing/shinian-release.p12'
        selected = input(f'密钥保存路径 [回车使用 {default}]：').strip()
        keystore = Path(selected).expanduser().resolve() if selected else default
        if keystore == ROOT or ROOT in keystore.parents:
            raise ValueError('密钥必须保存在项目目录之外，避免意外公开。')
        alias = input('密钥别名 [回车使用 shinian]：').strip() or 'shinian'
        if not re.fullmatch(r'[A-Za-z0-9_-]{1,64}', alias):
            raise ValueError('别名只能包含英文字母、数字、下划线和短横线。')
        if keystore.exists():
            print('使用已有密钥，不会覆盖文件。')
            signing_password = password('请输入这个密钥的密码：')
        else:
            signing_password = password('为正式密钥设置密码：', confirm=True)
            keystore.parent.mkdir(parents=True, exist_ok=True)
            environment = {**os.environ, 'SHINIAN_STORE_PASSWORD': signing_password}
            run(['keytool', '-genkeypair', '-noprompt', '-storetype', 'PKCS12', '-keystore', str(keystore),
                 '-alias', alias, '-keyalg', 'RSA', '-keysize', '3072', '-validity', '10000',
                 '-dname', 'CN=Shinian Developer', '-storepass:env', 'SHINIAN_STORE_PASSWORD',
                 '-keypass:env', 'SHINIAN_STORE_PASSWORD'], environment)
            keystore.chmod(0o600)
        configuration = {'storeFile': str(keystore), 'keyAlias': alias}
    environment = {**os.environ, 'SHINIAN_KEYSTORE': str(keystore), 'SHINIAN_KEY_ALIAS': alias,
                   'SHINIAN_STORE_PASSWORD': signing_password, 'SHINIAN_KEY_PASSWORD': signing_password}
    expected_digest = certificate_digest(keystore, alias, environment)
    if configuration.get('certificateSha256') and configuration['certificateSha256'] != expected_digest:
        raise ValueError('证书与之前的正式签名不一致，已停止构建。')
    configuration['certificateSha256'] = expected_digest
    CONFIG.write_text(json.dumps(configuration, ensure_ascii=False, indent=2) + '\n')
    CONFIG.chmod(0o600)
    print('密钥已验证；正在构建正式 APK 和 AAB。')
    run(['npm', 'test'])
    run(['npm', 'run', 'android:sync'])
    proxy = proxy_settings()
    network_args = []
    if proxy:
        proxy_url = f'http://{proxy[0]}:{proxy[1]}'
        environment.update({'HTTPS_PROXY': proxy_url, 'HTTP_PROXY': proxy_url, 'ALL_PROXY': proxy_url})
        network_args = [f'-Dhttps.proxyHost={proxy[0]}', f'-Dhttps.proxyPort={proxy[1]}',
                        f'-Dhttp.proxyHost={proxy[0]}', f'-Dhttp.proxyPort={proxy[1]}',
                        '-Dhttp.nonProxyHosts=localhost|127.0.0.1']
    run(['./gradlew', *network_args, ':app:assembleRelease', ':app:bundleRelease', '--console=plain',
         '--no-daemon', '--no-configuration-cache'], environment, directory=ROOT / 'android')
    sdk = Path(os.environ.get('ANDROID_HOME', str(Path.home() / 'Library/Android/sdk')))
    tools = sdk / 'build-tools' / '36.0.0'
    apk = ROOT / 'android/app/build/outputs/apk/release/app-release.apk'
    aab = ROOT / 'android/app/build/outputs/bundle/release/app-release.aab'
    verification = run([str(tools / 'apksigner'), 'verify', '--print-certs', str(apk)], environment, True)
    match = re.search(r'certificate SHA-256 digest: ([a-fA-F0-9]+)', verification.stdout)
    if not match or match.group(1).lower() != expected_digest:
        raise ValueError('安装包签名与所选密钥不一致，未生成分发文件。')
    bundle_check = run(['jarsigner', '-J-Duser.language=en', '-verify', str(aab)], environment, True)
    if 'jar verified.' not in bundle_check.stdout:
        raise ValueError('AAB 签名验证失败，未生成分发文件。')
    version = json.loads((ROOT / 'package.json').read_text())['version']
    destination = ROOT / 'releases' / f'v{version}'
    if destination.exists():
        raise ValueError(f'已有发布归档 {destination}，已保留原文件。请提升版本号后再次发布。')
    destination.parent.mkdir(exist_ok=True)
    with tempfile.TemporaryDirectory(dir=destination.parent, prefix='.signing-') as staging:
        staging_path = Path(staging)
        checksums = []
        for source, name in [(apk, f'shinian-{version}-release.apk'), (aab, f'shinian-{version}-release.aab')]:
            target = staging_path / name
            shutil.copy2(source, target)
            checksums.append(f'{hashlib.sha256(target.read_bytes()).hexdigest()}  {name}')
        (staging_path / 'SHA256SUMS.txt').write_text('\n'.join(checksums) + '\n')
        (staging_path / 'SIGNING-CERTIFICATE.txt').write_text(f'SHA-256: {expected_digest}\n')
        shutil.copytree(staging_path, destination)
    print(f'正式签名包已生成：{destination}')
    print(f'密钥文件：{keystore}')
    print('APK 发给安卓用户安装；AAB 用于后续提交 Google Play。')


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, subprocess.CalledProcessError, KeyboardInterrupt) as error:
        print(f'未完成：{error}', file=sys.stderr)
        sys.exit(1)
