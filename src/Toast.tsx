import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
} from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { font, shadow, Theme } from './theme';

type ToastState = {
  show: (message: string) => void;
  message: string | null;
};

const ToastContext = createContext<ToastState>({
  show: () => {},
  message: null,
});

export const useToast = () => useContext(ToastContext).show;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const show = useCallback((text: string) => {
    setMessage(text);
    if (timer.current) {
      clearTimeout(timer.current);
    }
    timer.current = setTimeout(() => setMessage(null), 2800);
  }, []);

  const state = useMemo(() => ({ show, message }), [show, message]);

  return (
    <ToastContext.Provider value={state}>{children}</ToastContext.Provider>
  );
}

export function ToastViewport({
  theme,
  bottomInset = 0,
}: {
  theme: Theme;
  bottomInset?: number;
}) {
  const { message } = useContext(ToastContext);
  const styles = useMemo(
    () => makeStyles(theme, bottomInset),
    [theme, bottomInset],
  );
  return (
    <View pointerEvents="none" style={styles.wrap}>
      {message !== null && (
        <View style={styles.toast}>
          <Text style={styles.text}>{message}</Text>
        </View>
      )}
    </View>
  );
}

const makeStyles = (theme: Theme, bottomInset: number) =>
  StyleSheet.create({
    wrap: {
      position: 'absolute',
      left: 0,
      right: 0,
      bottom: 24 + bottomInset,
      alignItems: 'center',
    },
    toast: {
      maxWidth: '90%',
      paddingHorizontal: 16,
      paddingVertical: 11,
      borderRadius: 12,
      backgroundColor: theme.text,
      ...shadow(theme.shadow, 6, 10, 0.3, 6),
    },
    text: font('medium', 14, { color: theme.bg }),
  });
