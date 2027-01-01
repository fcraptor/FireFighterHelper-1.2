import { RefObject, useCallback, useEffect, useRef, useState } from 'react';
import {
  Dimensions,
  Keyboard,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Platform,
  ScrollView,
  TextInput,
} from 'react-native';

/**
 * Zwraca bieżącą wysokość klawiatury ekranowej (0, gdy schowana).
 * Przydatne w modalach na Androidzie z Edge-to-Edge, gdzie KeyboardAvoidingView
 * często nie podnosi kontenera ponad klawiaturę.
 */
export function useKeyboardHeight(enabled: boolean = true): number {
  const [keyboardHeight, setKeyboardHeight] = useState(0);

  useEffect(() => {
    if (!enabled) {
      setKeyboardHeight(0);
      return;
    }

    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      setKeyboardHeight(Math.max(0, e.endCoordinates?.height ?? 0));
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [enabled]);

  return keyboardHeight;
}

export interface UseKeyboardScrollOptions {
  /** Zewnętrzny ref do ScrollView (opcjonalnie; jeśli brak, hook tworzy własny). */
  scrollViewRef?: RefObject<ScrollView | null>;
  /** Czy auto-przewijanie ma być aktywne (wyłącz np. gdy otwarty jest modal nad ekranem). */
  enabled?: boolean;
  /** Zapewniany odstęp między dolną krawędzią aktywnego pola a górą klawiatury (domyślnie 52). */
  clearance?: number;
  /** Dodatkowy zapas dolnego paddingu ScrollView przy otwartej klawiaturze (domyślnie 96). */
  extraBottomPadding?: number;
}

/**
 * Automatycznie powiększa dolny margines ScrollView o wysokość klawiatury
 * i płynnie przewija aktywne pole tekstowe ponad klawiaturę (Android Edge-to-Edge + iOS).
 */
export function useKeyboardScroll(options: UseKeyboardScrollOptions = {}) {
  const {
    scrollViewRef: externalRef,
    enabled = true,
    clearance = 52,
    extraBottomPadding = 96,
  } = options;

  const internalRef = useRef<ScrollView>(null);
  const scrollViewRef = externalRef ?? internalRef;

  const [keyboardHeight, setKeyboardHeight] = useState(0);
  const keyboardTopYRef = useRef(0);
  const scrollOffsetYRef = useRef(0);
  const isDraggingRef = useRef(false);
  const isMountedRef = useRef(true);
  const enabledRef = useRef(enabled);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  enabledRef.current = enabled;

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }
    };
  }, []);

  const scrollFocusedInputIntoView = useCallback(
    (delayMs: number = 90) => {
      if (scrollTimerRef.current) {
        clearTimeout(scrollTimerRef.current);
        scrollTimerRef.current = null;
      }

      scrollTimerRef.current = setTimeout(() => {
        scrollTimerRef.current = null;
        if (!isMountedRef.current || !enabledRef.current || keyboardTopYRef.current <= 0) {
          return;
        }

        const focusedInput = TextInput.State?.currentlyFocusedInput?.();
        if (!focusedInput || typeof focusedInput.measureInWindow !== 'function') {
          return;
        }

        focusedInput.measureInWindow((_x, y, _width, height) => {
          if (!isMountedRef.current || !enabledRef.current || keyboardTopYRef.current <= 0) {
            return;
          }
          const inputBottomY = y + height;
          const desiredMaxBottomY = keyboardTopYRef.current - clearance;
          if (inputBottomY > desiredMaxBottomY) {
            const delta = inputBottomY - desiredMaxBottomY;
            scrollViewRef.current?.scrollTo({
              y: Math.max(0, scrollOffsetYRef.current + delta),
              animated: true,
            });
          }
        });
      }, delayMs);
    },
    [clearance, scrollViewRef],
  );

  useEffect(() => {
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

    const showSub = Keyboard.addListener(showEvent, (e) => {
      const h = Math.max(0, e.endCoordinates?.height ?? 0);
      const screenY = e.endCoordinates?.screenY ?? 0;
      const topY = screenY > 0 ? screenY : Math.max(0, Dimensions.get('window').height - h);
      keyboardTopYRef.current = topY;
      setKeyboardHeight(h);
      if (enabledRef.current) {
        scrollFocusedInputIntoView(100);
      }
    });

    const hideSub = Keyboard.addListener(hideEvent, () => {
      keyboardTopYRef.current = 0;
      setKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, [scrollFocusedInputIntoView]);

  const onScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    scrollOffsetYRef.current = e.nativeEvent.contentOffset.y;
  }, []);

  const onScrollBeginDrag = useCallback(() => {
    isDraggingRef.current = true;
  }, []);

  const onScrollEndDrag = useCallback(() => {
    isDraggingRef.current = false;
  }, []);

  const onTouchEnd = useCallback(() => {
    if (isDraggingRef.current) {
      isDraggingRef.current = false;
      return;
    }
    if (enabledRef.current && keyboardTopYRef.current > 0) {
      scrollFocusedInputIntoView(140);
    }
  }, [scrollFocusedInputIntoView]);

  const onContentSizeChange = useCallback(() => {
    if (enabledRef.current && keyboardTopYRef.current > 0) {
      scrollFocusedInputIntoView(60);
    }
  }, [scrollFocusedInputIntoView]);

  return {
    scrollViewRef,
    keyboardHeight,
    keyboardPaddingBottom: keyboardHeight > 0 ? keyboardHeight + extraBottomPadding : 0,
    scrollFocusedInputIntoView,
    scrollViewProps: {
      onScroll,
      scrollEventThrottle: 16,
      onScrollBeginDrag,
      onScrollEndDrag,
      onTouchEnd,
      onContentSizeChange,
    },
  };
}
