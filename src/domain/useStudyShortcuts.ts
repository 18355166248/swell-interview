import { useEffect } from 'react';

export function useStudyShortcuts(actions: Record<string, () => void>) {
  useEffect(() => {
    function handle(event: KeyboardEvent) {
      // 输入、系统组合键、抽屉与连续按键不触发刷题，避免搜索时误标记或一按跳过多题。
      const target = event.target instanceof Element ? event.target : null;
      if (event.defaultPrevented || event.repeat || event.isComposing || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey
        || document.querySelector('[role="dialog"]')
        || target?.closest('input, textarea, select, [contenteditable="true"], [role="radio"], [role="tab"], [role="slider"]')) return;
      if (event.key === ' ' && target?.closest('button, a')) return;
      const action = actions[event.key];
      if (action) { event.preventDefault(); action(); }
    }
    window.addEventListener('keydown', handle);
    return () => window.removeEventListener('keydown', handle);
  }, [actions]);
}
