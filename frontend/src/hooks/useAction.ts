import { useCallback, useState } from 'react';
import { errorMessage } from '@/services/errors';

/** Runs something that can fail, and tracks its loading and error states. */
export function useAction() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const run = useCallback(async (action: () => Promise<unknown>): Promise<boolean> => {
    setPending(true);
    setError('');
    try {
      await action();
      return true;
    } catch (problem) {
      setError(errorMessage(problem));
      return false;
    } finally {
      setPending(false);
    }
  }, []);
  return { pending, error, setError, run };
}
