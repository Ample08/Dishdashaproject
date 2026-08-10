import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/Ionicons';
import {colors, fontFamily} from '../theme';

/**
 * Shared back-title header for the pushed profile screens (P3–P8). Playfair
 * title, chevron-back on the left, an optional trailing action on the right.
 */
export function StackHeader({
  title,
  onBack,
  right,
}: {
  title: string;
  onBack: () => void;
  right?: React.ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.bar, {paddingTop: insets.top + 8}]}>
      <Pressable
        style={styles.backBtn}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel="Go back"
        onPress={onBack}>
        <Icon name="chevron-back" size={24} color={colors.text.primary} />
      </Pressable>
      <Text style={styles.title} numberOfLines={1}>
        {title}
      </Text>
      <View style={styles.right}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 12,
    paddingBottom: 10,
  },
  backBtn: {width: 40, height: 40, alignItems: 'center', justifyContent: 'center'},
  title: {
    flex: 1,
    fontFamily: fontFamily.displayBold,
    fontSize: 22,
    color: colors.text.primary,
  },
  right: {minWidth: 40, alignItems: 'flex-end', justifyContent: 'center'},
});
