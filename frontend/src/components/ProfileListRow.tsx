import React from 'react';
import {Pressable, StyleSheet, Text, View} from 'react-native';
import Icon from 'react-native-vector-icons/Ionicons';
import {colors, fontFamily} from '../theme';

export function ProfileListRow({
  icon,
  title,
  subtitle,
  danger,
  onPress,
}: {
  icon: string;
  title: string;
  subtitle: string;
  danger?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({pressed}) => [styles.row, pressed && styles.pressed]}
      onPress={onPress}
      accessibilityRole="button">
      <View style={styles.iconWrap}>
        <Icon name={icon} size={24} color={colors.text.primary} />
      </View>
      <View style={styles.labels}>
        <Text style={[styles.title, danger && styles.danger]}>{title}</Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Icon name="chevron-forward" size={24} color={colors.text.primary} />
    </Pressable>
  );
}

export function ProfileRowDivider({inset = 60}: {inset?: number}) {
  return (
    <View style={[styles.dividerWrap, {paddingLeft: inset}]}>
      <View style={styles.divider} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    width: '100%',
  },
  pressed: {opacity: 0.6},
  iconWrap: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  labels: {flex: 1, gap: 2},
  title: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 15,
    color: colors.text.primary,
  },
  danger: {color: '#cb3e3e'},
  subtitle: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 13,
    color: colors.text.secondary,
  },
  dividerWrap: {paddingRight: 16},
  divider: {height: 1, backgroundColor: 'rgba(28,35,48,0.06)'},
});
