import { useEffect } from 'react';
import { Toaster, toast } from '@/components/base/toast/toast';

// Shown on mount, kept until the story leaves. Placed where Bica's stack sits.
export function States() {
  useEffect(() => {
    toast.success('Session archived', {
      description: 'Bring it back from the archive.',
      actions: [{ label: 'Undo' }],
      duration: Infinity,
    });
    toast.info('A new version is ready', { duration: Infinity });
    toast.error("Couldn't reach the server", {
      description: 'Check the connection and try again.',
      duration: Infinity,
    });
    return () => toast.dismiss();
  }, []);
  return (
    <>
      <span className="text-body-regular text-text-secondary">Toasts</span>
      <Toaster position="top-center" className="gap-2 sm:top-3" />
    </>
  );
}
