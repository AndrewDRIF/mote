#!/usr/bin/env python3
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def proxy_settings():
    configured = os.environ.get('HTTPS_PROXY') or os.environ.get('https_proxy') or os.environ.get('HTTP_PROXY') or os.environ.get('http_proxy')
    if configured:
        match = re.fullmatch(r'(?:https?://)?([^:]+):(\d+)', configured)
        if match:
            return match.groups()
    if sys.platform == 'darwin' and shutil.which('scutil'):
        output = subprocess.check_output(['scutil', '--proxy'], text=True)
        enabled = re.search(r'HTTPSEnable\s*:\s*1', output)
        host = re.search(r'HTTPSProxy\s*:\s*([^\s]+)', output)
        port = re.search(r'HTTPSPort\s*:\s*(\d+)', output)
        if enabled and host and port:
            return host.group(1), port.group(1)
    return None


PROXY = None
ENVIRONMENT = os.environ.copy()


def run(arguments, capture=True):
    return subprocess.run(arguments, cwd=ROOT, env=ENVIRONMENT, check=True, text=True,
                          stdout=subprocess.PIPE if capture else None).stdout


def main():
    global PROXY, ENVIRONMENT
    parser = argparse.ArgumentParser(description='Publish reviewed signed artifacts to a public GitHub repository.')
    parser.add_argument('repository', help='GitHub account/repository, for example yourname/shinian')
    arguments = parser.parse_args()
    repository = arguments.repository
    if not re.fullmatch(r'[A-Za-z0-9_-]+/[A-Za-z0-9_.-]+', repository):
        raise ValueError('仓库格式必须为 用户名/仓库名。')
    if not shutil.which('gh'):
        raise ValueError('请先安装 GitHub CLI 并运行 gh auth login。')
    PROXY = proxy_settings()
    if PROXY:
        proxy_url = f'http://{PROXY[0]}:{PROXY[1]}'
        ENVIRONMENT.update({'HTTPS_PROXY': proxy_url, 'HTTP_PROXY': proxy_url, 'ALL_PROXY': proxy_url})
    run(['gh', 'auth', 'status'], False)
    if run(['git', 'branch', '--show-current']).strip() != 'main' or run(['git', 'status', '--porcelain']).strip():
        raise ValueError('请先完成评审、提交并合并到 main，保持工作区干净。')
    version = json.loads((ROOT / 'package.json').read_text())['version']
    tag = f'v{version}'
    if run(['git', 'rev-parse', 'HEAD']).strip() != run(['git', 'rev-parse', f'{tag}^{{commit}}']).strip():
        raise ValueError('发布标签必须指向当前 main 提交。')
    tracked = run(['git', 'ls-files']).splitlines()
    forbidden = [path for path in tracked if re.search(r'(^|/)(\.env[^/]*|signing\.local\.json|local\.properties|keystore\.properties)$|\.(p12|pfx|jks|keystore|pem|key|apk|aab)$', path)]
    if forbidden:
        raise ValueError('仓库包含不应公开的本机或密钥文件：' + ', '.join(forbidden))
    folder = ROOT / 'releases' / tag
    names = [f'shinian-{version}-release.apk', f'shinian-{version}-release.aab']
    expected = {line.split('  ', 1)[1]: line.split('  ', 1)[0] for line in (folder / 'SHA256SUMS.txt').read_text().splitlines()}
    for name in names:
        if hashlib.sha256((folder / name).read_bytes()).hexdigest() != expected.get(name):
            raise ValueError(f'{name} 校验失败，请重新构建。')
    configuration = json.loads((ROOT / 'android/signing.local.json').read_text())
    sdk = Path(os.environ.get('ANDROID_HOME', str(Path.home() / 'Library/Android/sdk')))
    verification = run([str(sdk / 'build-tools/36.0.0/apksigner'), 'verify', '--print-certs', str(folder / names[0])])
    match = re.search(r'certificate SHA-256 digest: ([a-fA-F0-9]+)', verification)
    if not match or match.group(1).lower() != configuration['certificateSha256']:
        raise ValueError('APK 没有使用本机配置的正式密钥签名，禁止上传。')
    notes = ROOT / 'docs/releases' / f'{tag}.md'
    if not notes.is_file():
        raise ValueError(f'缺少发布说明 {notes}')
    remotes = run(['git', 'remote']).splitlines()
    if 'origin' not in remotes:
        available = subprocess.run(['gh', 'repo', 'view', repository, '--json', 'nameWithOwner'], cwd=ROOT,
                                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        if available.returncode == 0:
            information = json.loads(run(['gh', 'repo', 'view', repository, '--json', 'isEmpty,isPrivate']))
            if not information['isEmpty'] or information['isPrivate']:
                raise ValueError('目标仓库必须为空的公开仓库；不会覆盖或改变已有仓库。')
            run(['git', 'remote', 'add', 'origin', f'https://github.com/{repository}.git'])
        else:
            run(['gh', 'repo', 'create', repository, '--public', '--source', str(ROOT), '--remote', 'origin',
                 '--description', '拾念：本地优先的安卓灵感记录与待办工具'], False)
    remote_url = run(['git', 'remote', 'get-url', 'origin']).strip()
    if remote_url not in [f'https://github.com/{repository}.git', f'git@github.com:{repository}.git', f'https://github.com/{repository}']:
        raise ValueError('origin 与指定仓库不一致，已停止。')
    information = json.loads(run(['gh', 'repo', 'view', repository, '--json', 'isPrivate']))
    if information['isPrivate']:
        raise ValueError('目标是私有仓库，不会自动更改可见性。')
    proxy_args = ['-c', f'http.proxy=http://{PROXY[0]}:{PROXY[1]}'] if PROXY else []
    run(['git', *proxy_args, 'push', '-u', 'origin', 'main'], False)
    run(['git', *proxy_args, 'push', 'origin', tag], False)
    assets = [str(folder / name) for name in names + ['SHA256SUMS.txt', 'SIGNING-CERTIFICATE.txt']]
    run(['gh', 'release', 'create', tag, *assets, '--repo', repository, '--verify-tag',
         '--title', f'拾念 {version}', '--notes-file', str(notes)], False)
    print(run(['gh', 'release', 'view', tag, '--repo', repository, '--json', 'url', '--jq', '.url']).strip())


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, KeyError, subprocess.CalledProcessError) as error:
        print(f'发布未完成：{error}', file=sys.stderr)
        sys.exit(1)
