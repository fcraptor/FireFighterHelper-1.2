import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Image,
  ImageSourcePropType,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Gesture, GestureDetector, GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';

interface IgoImageZoomModalProps {
  visible: boolean;
  source: ImageSourcePropType | null;
  caption?: string;
  onClose: () => void;
}

export function IgoImageZoomModal({
  visible,
  source,
  caption,
  onClose,
}: IgoImageZoomModalProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const [displayScale, setDisplayScale] = useState(100);

  const canvasWidth = Math.max(240, screenWidth - 24);
  const canvasHeight = Math.max(240, screenHeight * 0.68);

  const scale = useSharedValue(1);
  const savedScale = useSharedValue(1);
  const translateX = useSharedValue(0);
  const translateY = useSharedValue(0);
  const savedTranslateX = useSharedValue(0);
  const savedTranslateY = useSharedValue(0);
  const focalX = useSharedValue(0);
  const focalY = useSharedValue(0);

  const updateDisplayScale = useCallback((nextScale: number) => {
    setDisplayScale(Math.round(nextScale * 100));
  }, []);

  const resetZoom = useCallback(() => {
    scale.value = withSpring(1);
    translateX.value = withSpring(0);
    translateY.value = withSpring(0);
    savedScale.value = 1;
    savedTranslateX.value = 0;
    savedTranslateY.value = 0;
    setDisplayScale(100);
  }, [scale, translateX, translateY, savedScale, savedTranslateX, savedTranslateY]);

  useEffect(() => {
    if (visible) {
      scale.value = 1;
      translateX.value = 0;
      translateY.value = 0;
      savedScale.value = 1;
      savedTranslateX.value = 0;
      savedTranslateY.value = 0;
      setDisplayScale(100);
    }
  }, [visible, source, scale, translateX, translateY, savedScale, savedTranslateX, savedTranslateY]);

  const handleZoomIn = () => {
    const next = Math.min(scale.value + 0.75, 5);
    scale.value = withSpring(next);
    savedScale.value = next;
    setDisplayScale(Math.round(next * 100));
  };

  const handleZoomOut = () => {
    const next = Math.max(scale.value - 0.75, 1);
    scale.value = withSpring(next);
    savedScale.value = next;
    if (next <= 1) {
      translateX.value = withSpring(0);
      translateY.value = withSpring(0);
      savedTranslateX.value = 0;
      savedTranslateY.value = 0;
    }
    setDisplayScale(Math.round(next * 100));
  };

  const composedGesture = useMemo(() => {
    const pinchGesture = Gesture.Pinch()
      .onStart((event) => {
        savedScale.value = scale.value;
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
        focalX.value = event.focalX;
        focalY.value = event.focalY;
      })
      .onUpdate((event) => {
        const nextScale = Math.min(Math.max(savedScale.value * event.scale, 1), 5);
        const centerX = canvasWidth / 2;
        const centerY = canvasHeight / 2;
        const scaleDiff = nextScale - savedScale.value;
        const focalOffsetX = ((focalX.value - centerX) * scaleDiff) / savedScale.value;
        const focalOffsetY = ((focalY.value - centerY) * scaleDiff) / savedScale.value;

        scale.value = nextScale;
        translateX.value = savedTranslateX.value - focalOffsetX;
        translateY.value = savedTranslateY.value - focalOffsetY;
      })
      .onEnd(() => {
        savedScale.value = scale.value;
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;

        if (scale.value <= 1.02) {
          runOnJS(resetZoom)();
        } else {
          const maxTranslateX = ((scale.value - 1) * canvasWidth) / 2;
          const maxTranslateY = ((scale.value - 1) * canvasHeight) / 2;

          if (Math.abs(translateX.value) > maxTranslateX) {
            const clampedX = Math.sign(translateX.value) * maxTranslateX;
            translateX.value = withSpring(clampedX);
            savedTranslateX.value = clampedX;
          }
          if (Math.abs(translateY.value) > maxTranslateY) {
            const clampedY = Math.sign(translateY.value) * maxTranslateY;
            translateY.value = withSpring(clampedY);
            savedTranslateY.value = clampedY;
          }
          runOnJS(updateDisplayScale)(scale.value);
        }
      });

    const panGesture = Gesture.Pan()
      .onStart(() => {
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
      })
      .onUpdate((event) => {
        if (scale.value > 1) {
          const maxTranslateX = ((scale.value - 1) * canvasWidth) / 2;
          const maxTranslateY = ((scale.value - 1) * canvasHeight) / 2;

          translateX.value = Math.min(
            Math.max(savedTranslateX.value + event.translationX, -maxTranslateX),
            maxTranslateX,
          );
          translateY.value = Math.min(
            Math.max(savedTranslateY.value + event.translationY, -maxTranslateY),
            maxTranslateY,
          );
        }
      })
      .onEnd(() => {
        savedTranslateX.value = translateX.value;
        savedTranslateY.value = translateY.value;
      });

    const doubleTapGesture = Gesture.Tap()
      .numberOfTaps(2)
      .onEnd((event) => {
        if (scale.value > 1.05) {
          runOnJS(resetZoom)();
        } else {
          const targetScale = 2.5;
          const centerX = canvasWidth / 2;
          const centerY = canvasHeight / 2;
          const offsetX = (event.x - centerX) * (targetScale - 1);
          const offsetY = (event.y - centerY) * (targetScale - 1);

          scale.value = withSpring(targetScale);
          translateX.value = withSpring(-offsetX);
          translateY.value = withSpring(-offsetY);
          savedScale.value = targetScale;
          savedTranslateX.value = -offsetX;
          savedTranslateY.value = -offsetY;
          runOnJS(updateDisplayScale)(targetScale);
        }
      });

    return Gesture.Simultaneous(pinchGesture, panGesture, doubleTapGesture);
  }, [
    scale,
    savedScale,
    translateX,
    savedTranslateX,
    translateY,
    savedTranslateY,
    focalX,
    focalY,
    canvasWidth,
    canvasHeight,
    resetZoom,
    updateDisplayScale,
  ]);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { translateY: translateY.value },
      { scale: scale.value },
    ],
  }));

  if (!source) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      statusBarTranslucent
    >
      {Platform.OS === 'web' ? (
        <View
          style={[
            styles.modalContainer,
            { paddingTop: Math.max(16, insets.top + 8), paddingBottom: Math.max(16, insets.bottom + 8) },
          ]}
        >
          <View style={styles.modalHeader}>
            <Text style={styles.captionText} numberOfLines={1}>
              {caption || 'Podgląd ilustracji'}
            </Text>
            <TouchableOpacity style={styles.closeButton} onPress={onClose} accessibilityLabel="Zamknij podgląd">
              <Ionicons name="close" size={26} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
          <View style={styles.imageStage}>
            <View style={[styles.whiteSheet, { width: canvasWidth, height: canvasHeight }]}>
              <Image source={source} style={styles.fullImage} resizeMode="contain" />
            </View>
          </View>
        </View>
      ) : (
        <GestureHandlerRootView
          style={[
            styles.modalContainer,
            { paddingTop: Math.max(16, insets.top + 8), paddingBottom: Math.max(18, insets.bottom + 12) },
          ]}
        >
          <View style={styles.modalHeader}>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              accessibilityLabel="Zamknij podgląd"
            >
              <Ionicons name="close" size={26} color="#FFFFFF" />
            </TouchableOpacity>

            <Text style={styles.captionText} numberOfLines={1}>
              {caption || 'Podgląd ilustracji'}
            </Text>

            <TouchableOpacity
              style={styles.scaleButton}
              onPress={resetZoom}
              accessibilityLabel="Resetuj powiększenie"
            >
              <Text style={styles.scaleText}>{displayScale}%</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.imageStage}>
            <GestureDetector gesture={composedGesture}>
              <Animated.View
                style={[
                  styles.whiteSheet,
                  { width: canvasWidth, height: canvasHeight },
                  animatedStyle,
                ]}
              >
                <Image source={source} style={styles.fullImage} resizeMode="contain" />
              </Animated.View>
            </GestureDetector>
          </View>

          <View style={styles.footerRow}>
            <Text style={styles.hintText}>
              Uszczypnij dwoma palcami lub stuknij dwukrotnie, aby powiększyć
            </Text>
            <View style={styles.zoomControls}>
              <TouchableOpacity
                style={[styles.zoomButton, displayScale <= 100 && styles.zoomButtonDisabled]}
                onPress={handleZoomOut}
                disabled={displayScale <= 100}
                accessibilityLabel="Pomniejsz"
              >
                <Ionicons name="remove" size={26} color={displayScale <= 100 ? '#777' : '#FFF'} />
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.resetButton}
                onPress={resetZoom}
                accessibilityLabel="Resetuj widok"
              >
                <Ionicons name="refresh" size={20} color="#FFF" />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.zoomButton, displayScale >= 500 && styles.zoomButtonDisabled]}
                onPress={handleZoomIn}
                disabled={displayScale >= 500}
                accessibilityLabel="Powiększ"
              >
                <Ionicons name="add" size={26} color={displayScale >= 500 ? '#777' : '#FFF'} />
              </TouchableOpacity>
            </View>
          </View>
        </GestureHandlerRootView>
      )}
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalContainer: {
    flex: 1,
    backgroundColor: 'rgba(10, 14, 22, 0.94)',
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 10,
    zIndex: 10,
  },
  closeButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  captionText: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    textAlign: 'center',
  },
  scaleButton: {
    minWidth: 58,
    height: 38,
    paddingHorizontal: 10,
    borderRadius: 19,
    backgroundColor: 'rgba(255, 255, 255, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scaleText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  imageStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  whiteSheet: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fullImage: {
    width: '100%',
    height: '100%',
  },
  footerRow: {
    alignItems: 'center',
    paddingTop: 10,
    paddingHorizontal: 16,
    gap: 10,
  },
  hintText: {
    color: 'rgba(255, 255, 255, 0.72)',
    fontSize: 12,
    textAlign: 'center',
  },
  zoomControls: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 18,
  },
  zoomButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  zoomButtonDisabled: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  resetButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
