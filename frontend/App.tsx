import React from 'react';
import {Pressable, StatusBar, StyleSheet, Text, useColorScheme, View} from 'react-native';
import {GestureHandlerRootView} from 'react-native-gesture-handler';
import {NavigationContainer} from '@react-navigation/native';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import Toast, {type ToastConfig} from 'react-native-toast-message';
import Icon from 'react-native-vector-icons/Ionicons';
import {RootNavigator} from './src/navigation/RootNavigator';
import {AuthProvider} from './src/state/AuthContext';
import {CartProvider} from './src/state/CartContext';
import {OrderProvider} from './src/state/OrderContext';
import {ReservationProvider} from './src/state/ReservationContext';
import {LoyaltyProvider} from './src/state/LoyaltyContext';
import {CateringProvider} from './src/state/CateringContext';
import {colors, fontFamily} from './src/theme';

type ToastVariant = 'success' | 'error' | 'info';

const VARIANT_META: Record<
  ToastVariant,
  {icon: string; color: string}
> = {
  success: {icon: 'checkmark-circle', color: colors.status.success},
  error: {icon: 'alert-circle', color: colors.status.error},
  info: {icon: 'information-circle', color: colors.brand.navy},
};

/**
 * App toast — a tap-anywhere / ✕-to-dismiss card. The library's built-in
 * swipe-to-dismiss is unreliable under reanimated 4 + gesture-handler 3 (the
 * toast would stick / stack), so we drive dismissal ourselves with a Pressable
 * that calls Toast.hide(); auto-hide still runs via the library timer.
 */
function AppToast({
  text1,
  text2,
  variant,
}: {
  text1?: string;
  text2?: string;
  variant: ToastVariant;
}) {
  const meta = VARIANT_META[variant];
  return (
    <Pressable
      style={[styles.toast, {borderLeftColor: meta.color}]}
      onPress={() => Toast.hide()}
      accessibilityRole="button"
      accessibilityLabel={`Dismiss: ${text1 ?? ''}`}>
      <Icon name={meta.icon} size={20} color={meta.color} />
      <View style={styles.toastBody}>
        {text1 ? <Text style={styles.toastTitle}>{text1}</Text> : null}
        {text2 ? <Text style={styles.toastSub}>{text2}</Text> : null}
      </View>
      <Icon name="close" size={16} color={colors.text.tertiary} />
    </Pressable>
  );
}

const toastConfig: ToastConfig = {
  success: ({text1, text2}) => (
    <AppToast text1={text1} text2={text2} variant="success" />
  ),
  error: ({text1, text2}) => (
    <AppToast text1={text1} text2={text2} variant="error" />
  ),
  info: ({text1, text2}) => (
    <AppToast text1={text1} text2={text2} variant="info" />
  ),
  referralError: ({text1, props}) => (
    <Pressable style={styles.referralToast} onPress={() => Toast.hide()}>
      <View style={styles.toastIcon}>
        <Icon name="alert-outline" size={13} color={colors.status.error} />
      </View>
      <Text style={styles.toastText}>{text1}</Text>
      <Pressable hitSlop={8} onPress={props?.onRetry}>
        <Text style={styles.toastRetry}>Retry</Text>
      </Pressable>
    </Pressable>
  ),
};

function App() {
  const isDarkMode = useColorScheme() === 'dark';

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <NavigationContainer>
          <StatusBar
            barStyle={isDarkMode ? 'light-content' : 'dark-content'}
          />
          <AuthProvider>
            <CartProvider>
              <OrderProvider>
                <ReservationProvider>
                  <LoyaltyProvider>
                    <CateringProvider>
                      <RootNavigator />
                    </CateringProvider>
                  </LoyaltyProvider>
                </ReservationProvider>
              </OrderProvider>
            </CartProvider>
          </AuthProvider>
          <Toast config={toastConfig} />
        </NavigationContainer>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  toast: {
    width: '92%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderLeftWidth: 4,
    backgroundColor: colors.brand.white,
    shadowColor: '#000000',
    shadowOpacity: 0.14,
    shadowRadius: 12,
    shadowOffset: {width: 0, height: 4},
    elevation: 6,
  },
  toastBody: {flex: 1, gap: 2},
  toastTitle: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 14,
    color: colors.text.primary,
  },
  toastSub: {
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    lineHeight: 16,
    color: colors.text.secondary,
  },
  referralToast: {
    width: '88%',
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingLeft: 12,
    paddingRight: 14,
    borderRadius: 12,
    backgroundColor: colors.brand.navy,
    shadowColor: '#000000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: {width: 0, height: 4},
    elevation: 6,
  },
  toastIcon: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.4,
    borderColor: colors.status.error,
    alignItems: 'center',
    justifyContent: 'center',
  },
  toastText: {
    flex: 1,
    fontFamily: fontFamily.bodyRegular,
    fontSize: 12,
    color: colors.text.inverse,
  },
  toastRetry: {
    fontFamily: fontFamily.bodyBold,
    fontSize: 12,
    color: colors.text.inverse,
  },
});

export default App;
