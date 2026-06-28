import { createContext, useCallback, useContext, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Modal } from './Modal';
import { Button } from './Button';

type ConfirmFn = (message: string) => Promise<boolean>;
const Ctx = createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const { t } = useTranslation();
  const [message, setMessage] = useState<string | null>(null);
  const resolver = useRef<(v: boolean) => void>();

  const confirm = useCallback<ConfirmFn>((msg) => {
    setMessage(msg);
    return new Promise<boolean>((resolve) => {
      resolver.current = resolve;
    });
  }, []);

  const done = (value: boolean) => {
    resolver.current?.(value);
    resolver.current = undefined;
    setMessage(null);
  };

  return (
    <Ctx.Provider value={confirm}>
      {children}
      <Modal open={message !== null} onClose={() => done(false)} title={t('common.confirmDelete')}>
        <p className="text-sm text-gray-700">{message}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => done(false)}>
            {t('common.cancel')}
          </Button>
          <Button variant="danger" onClick={() => done(true)}>
            {t('common.delete')}
          </Button>
        </div>
      </Modal>
    </Ctx.Provider>
  );
}

export function useConfirm() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useConfirm must be used within ConfirmProvider');
  return ctx;
}
