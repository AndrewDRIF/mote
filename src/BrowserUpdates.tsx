import { useRegisterSW } from 'virtual:pwa-register/react';
export default function BrowserUpdates({ canUpdate }: { canUpdate: boolean }) {
  const { needRefresh: [needRefresh], updateServiceWorker } = useRegisterSW();
  if (!needRefresh) return null;
  return <div className="update-banner" role="status"><span>有新版本可用</span><button disabled={!canUpdate} onClick={() => { void updateServiceWorker(true); }}>{canUpdate ? '更新并重新打开' : '保存并关闭窗口后更新'}</button></div>;
}
