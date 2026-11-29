import { useEffect } from 'react';
import { Toaster, toast } from '@/components/base/toast/toast';

// Shown on mount, kept until the story leaves.
export function States() {
  useEffect(() => {
    toast('Session archived', {
      description: 'Bring it back from the archive.',
      actions: [{ label: 'Undo' }],
      duration: Infinity,
    });
    toast.success('Pull request merged', { duration: Infinity });
    toast.info('A new version is ready', {
      description: 'Restart Bica to update.',
      duration: Infinity,
    });
    toast.error("Couldn't reach the server", {
      description: 'Check the connection and try again.',
      duration: Infinity,
    });
    return () => toast.dismiss();
  }, []);
  return (
    <>
      <span className="text-body-regular text-text-secondary">Toasts</span>
      <Toaster limit={4} />
    </>
  );
}
