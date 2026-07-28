import React, {useEffect, useState} from 'react';
import {StyleSheet, Text, View} from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import {fetchEarnWays, useRemote} from '../../services/contentService';
import {colors, fontFamily} from '../../theme';

const SEP = '     ✦     ';

/**
 * EarnMarquee (Figma 4039:178) — the looping ticker under the loyalty header.
 * Two copies of the same text scroll left seamlessly. Copy is the admin-managed
 * "ways to earn" list (GET /api/app/loyalty/earn-ways).
 *
 * There's no loading/error UI here by design — it's a decorative ticker, so it
 * simply renders nothing (collapsing to zero height) until the copy arrives or
 * if the request fails.
 */
export function EarnMarquee() {
  const [w, setW] = useState(0);
  const x = useSharedValue(0);
  const {data: earnWays} = useRemote(fetchEarnWays, []);

  const lines = (earnWays ?? []).map(way =>
    way.points > 0 ? `${way.title} · ${way.points} pts` : way.title,
  );
  const text = lines.length ? lines.join(SEP) + SEP : '';

  useEffect(() => {
    if (w > 0) {
      x.value = 0;
      x.value = withRepeat(
        withTiming(-w, {duration: w * 28, easing: Easing.linear}),
        -1,
        false,
      );
    }
  }, [w, x, text]);

  const style = useAnimatedStyle(() => ({transform: [{translateX: x.value}]}));

  if (!text) {
    return null;
  }

  const TEXT = text;

  return (
    <View style={styles.root} pointerEvents="none">
      <Animated.View style={[styles.row, style]}>
        <Text
          style={styles.text}
          numberOfLines={1}
          onLayout={e => setW(e.nativeEvent.layout.width)}>
          {TEXT}
        </Text>
        <Text style={styles.text} numberOfLines={1}>
          {TEXT}
        </Text>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {height: 24, overflow: 'hidden', justifyContent: 'center'},
  row: {flexDirection: 'row'},
  text: {
    fontFamily: fontFamily.bodyMedium,
    fontSize: 11,
    color: colors.brand.ivory,
  },
});
