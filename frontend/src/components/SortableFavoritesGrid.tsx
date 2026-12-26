import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  LayoutChangeEvent,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { FavoriteItem } from '../types';
import { CategoryConfig } from '../utils/categoryConfig';
import { getFavoriteVisual } from '../utils/favoritesHelper';
import { colors as appColors } from '../contexts/ThemeContext';

const GRID_COLUMNS = 2;
const GRID_GAP = 12;
const TILE_HEIGHT = 76;

const SPRING_CONFIG = {
  damping: 22,
  stiffness: 260,
  mass: 0.7,
};

interface SortableFavoritesGridProps {
  favorites: FavoriteItem[];
  categories: readonly CategoryConfig[];
  colors: typeof appColors.light;
  isEditing: boolean;
  onPressItem: (item: FavoriteItem) => void;
  onLongPressEnterEdit: () => void;
  onRemoveItem: (id: string) => void;
  onMoveItemById: (id: string, toIndex: number) => void;
  onDraggingChange?: (dragging: boolean) => void;
}

interface DraggableTileProps {
  item: FavoriteItem;
  index: number;
  totalCount: number;
  tileWidth: number;
  categories: readonly CategoryConfig[];
  colors: typeof appColors.light;
  onRemove: (id: string) => void;
  onDragStart: (id: string) => void;
  onMoveById: (id: string, toIndex: number) => void;
  onDragEnd: () => void;
}

function DraggableFavoriteTile({
  item,
  index,
  totalCount,
  tileWidth,
  categories,
  colors,
  onRemove,
  onDragStart,
  onMoveById,
  onDragEnd,
}: DraggableTileProps) {
  const visual = getFavoriteVisual(item, categories, colors.primary);
  const col = index % GRID_COLUMNS;
  const row = Math.floor(index / GRID_COLUMNS);
  const targetX = col * (tileWidth + GRID_GAP);
  const targetY = row * (TILE_HEIGHT + GRID_GAP);

  const posX = useSharedValue(targetX);
  const posY = useSharedValue(targetY);
  const startX = useSharedValue(targetX);
  const startY = useSharedValue(targetY);
  const isDragging = useSharedValue(false);
  const lastTargetIndex = useSharedValue(index);

  // Smoothly animate non-dragged tiles to their new slot when order changes
  useEffect(() => {
    if (!isDragging.value) {
      posX.value = withSpring(targetX, SPRING_CONFIG);
      posY.value = withSpring(targetY, SPRING_CONFIG);
      lastTargetIndex.value = index;
    }
  }, [targetX, targetY, index, isDragging, posX, posY, lastTargetIndex]);

  const panGesture = Gesture.Pan()
    .activateAfterLongPress(160)
    .onStart(() => {
      isDragging.value = true;
      startX.value = posX.value;
      startY.value = posY.value;
      lastTargetIndex.value = index;
      runOnJS(onDragStart)(item.id);
    })
    .onUpdate((event) => {
      const nextX = startX.value + event.translationX;
      const nextY = startY.value + event.translationY;
      posX.value = nextX;
      posY.value = nextY;

      const stepX = tileWidth + GRID_GAP;
      const stepY = TILE_HEIGHT + GRID_GAP;
      const maxRow = Math.max(0, Math.floor((totalCount - 1) / GRID_COLUMNS));
      const hoverCol = Math.max(0, Math.min(GRID_COLUMNS - 1, Math.round(nextX / stepX)));
      const hoverRow = Math.max(0, Math.min(maxRow, Math.round(nextY / stepY)));
      const hoverIndex = Math.max(0, Math.min(totalCount - 1, hoverRow * GRID_COLUMNS + hoverCol));

      if (hoverIndex !== lastTargetIndex.value) {
        lastTargetIndex.value = hoverIndex;
        runOnJS(onMoveById)(item.id, hoverIndex);
      }
    })
    .onFinalize(() => {
      isDragging.value = false;
      const finalIdx = lastTargetIndex.value;
      const finalCol = finalIdx % GRID_COLUMNS;
      const finalRow = Math.floor(finalIdx / GRID_COLUMNS);
      posX.value = withSpring(finalCol * (tileWidth + GRID_GAP), SPRING_CONFIG);
      posY.value = withSpring(finalRow * (TILE_HEIGHT + GRID_GAP), SPRING_CONFIG);
      runOnJS(onDragEnd)();
    });

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: posX.value },
      { translateY: posY.value },
      { scale: withTiming(isDragging.value ? 1.05 : 1, { duration: 130 }) },
    ],
    zIndex: isDragging.value ? 100 : 1,
    elevation: isDragging.value ? 8 : 2,
    opacity: isDragging.value ? 0.95 : 1,
  }));

  return (
    <GestureDetector gesture={panGesture}>
      <Animated.View
        style={[
          styles.draggableTileWrapper,
          {
            width: tileWidth,
            height: TILE_HEIGHT,
          },
          animatedStyle,
        ]}
      >
        <View
          style={[
            styles.tileInner,
            styles.tileEditing,
            {
              backgroundColor: colors.card,
              borderColor: colors.primary,
            },
          ]}
        >
          <View style={[styles.tileIcon, { backgroundColor: visual.color }]}>
            <Ionicons name={visual.icon} size={20} color="#FFFFFF" />
          </View>
          <View style={styles.tileTextWrap}>
            <Text style={[styles.tileTitle, { color: colors.text }]} numberOfLines={2}>
              {item.title}
            </Text>
            <View style={styles.dragHintRow}>
              <Ionicons name="reorder-two" size={14} color={colors.textSecondary} />
              <Text style={[styles.tileTypeLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                Przytrzymaj
              </Text>
            </View>
          </View>

          <TouchableOpacity
            style={[styles.removeBadge, { backgroundColor: colors.error }]}
            onPress={() => onRemove(item.id)}
            hitSlop={8}
            accessibilityLabel={`Usuń ${item.title} z ulubionych`}
          >
            <Ionicons name="close" size={14} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </Animated.View>
    </GestureDetector>
  );
}

export function SortableFavoritesGrid({
  favorites,
  categories,
  colors,
  isEditing,
  onPressItem,
  onLongPressEnterEdit,
  onRemoveItem,
  onMoveItemById,
  onDraggingChange,
}: SortableFavoritesGridProps) {
  const [containerWidth, setContainerWidth] = useState(0);

  const handleLayout = useCallback((event: LayoutChangeEvent) => {
    const nextWidth = Math.floor(event.nativeEvent.layout.width);
    if (nextWidth > 0 && nextWidth !== containerWidth) {
      setContainerWidth(nextWidth);
    }
  }, [containerWidth]);

  const handleDragStart = useCallback(() => {
    onDraggingChange?.(true);
    if (Platform.OS !== 'web') {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    }
  }, [onDraggingChange]);

  const handleMoveById = useCallback(
    (id: string, toIndex: number) => {
      onMoveItemById(id, toIndex);
      if (Platform.OS !== 'web') {
        Haptics.selectionAsync().catch(() => {});
      }
    },
    [onMoveItemById],
  );

  const handleDragEnd = useCallback(() => {
    onDraggingChange?.(false);
  }, [onDraggingChange]);

  const tileWidth =
    containerWidth > 0 ? (containerWidth - GRID_GAP * (GRID_COLUMNS - 1)) / GRID_COLUMNS : 0;
  const rows = Math.ceil(favorites.length / GRID_COLUMNS);
  const gridHeight =
    rows > 0 ? rows * TILE_HEIGHT + (rows - 1) * GRID_GAP : 0;

  // Normal view mode (non-editing): fast native 2-column grid with tap & long-press to edit
  if (!isEditing || tileWidth <= 0) {
    return (
      <View style={styles.staticGrid} onLayout={handleLayout}>
        {favorites.map((item) => {
          const visual = getFavoriteVisual(item, categories, colors.primary);
          return (
            <TouchableOpacity
              key={item.id}
              activeOpacity={0.8}
              onPress={() => onPressItem(item)}
              onLongPress={() => {
                if (Platform.OS !== 'web') {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                }
                onLongPressEnterEdit();
              }}
              delayLongPress={320}
              style={[
                styles.staticTile,
                {
                  backgroundColor: colors.card,
                  borderColor: colors.border,
                  height: TILE_HEIGHT,
                },
              ]}
              testID={`home-favorite-tile-${item.id}`}
            >
              <View style={[styles.tileIcon, { backgroundColor: visual.color }]}>
                <Ionicons name={visual.icon} size={20} color="#FFFFFF" />
              </View>
              <View style={styles.tileTextWrap}>
                <Text style={[styles.tileTitle, { color: colors.text }]} numberOfLines={2}>
                  {item.title}
                </Text>
                <Text style={[styles.tileTypeLabel, { color: colors.textSecondary }]} numberOfLines={1}>
                  {visual.typeLabel}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    );
  }

  // Edit / drag-and-drop mode
  return (
    <View
      style={[styles.draggableGridContainer, { height: gridHeight }]}
      onLayout={handleLayout}
    >
      {favorites.map((item, index) => (
        <DraggableFavoriteTile
          key={item.id}
          item={item}
          index={index}
          totalCount={favorites.length}
          tileWidth={tileWidth}
          categories={categories}
          colors={colors}
          onRemove={onRemoveItem}
          onDragStart={handleDragStart}
          onMoveById={handleMoveById}
          onDragEnd={handleDragEnd}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  staticGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: GRID_GAP,
  },
  staticTile: {
    width: '48.2%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  draggableGridContainer: {
    position: 'relative',
    width: '100%',
  },
  draggableTileWrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
  },
  tileInner: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  tileEditing: {
    borderStyle: 'dashed',
    borderWidth: 1.5,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.14,
    shadowRadius: 4,
  },
  tileIcon: {
    borderRadius: 8,
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    flexShrink: 0,
  },
  tileTextWrap: {
    flex: 1,
    justifyContent: 'center',
  },
  tileTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    lineHeight: 17,
  },
  tileTypeLabel: {
    fontSize: 11,
    marginTop: 2,
  },
  dragHintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 2,
  },
  removeBadge: {
    position: 'absolute',
    top: -7,
    right: -7,
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
});
