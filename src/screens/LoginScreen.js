import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StatusBar,
  KeyboardAvoidingView,
  Platform,
  Alert,
  Animated,
  ScrollView,
  Image,
  Modal,
  Linking,
  ActivityIndicator,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import Logo from '../assets/logo.png';
import BrandLogoBlack from '../../workorio-design/img/logoblack.png';
import Msg91Logo from '../../workorio-design/img/msg91.jpeg';
import OlaMapLogo from '../../workorio-design/img/olamap.png';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAppDispatch, useAppSelector } from '../store/hooks';
import { loginUser, clearError } from '../store/slices/authSlice';
import { styles } from '../css/LoginScreenStyles';

const LoginScreen = ({ navigation }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isPasswordVisible, setIsPasswordVisible] = useState(false);
  const [keepSignedIn, setKeepSignedIn] = useState(true);
  const [focusedField, setFocusedField] = useState(null);
  const [showSplash, setShowSplash] = useState(false);

  // Redux hooks
  const dispatch = useAppDispatch();
  const { isLoading, error, isAuthenticated, versionMismatch } = useAppSelector((state) => state.auth);

  // Animation values
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const logoScale = useRef(new Animated.Value(0.8)).current;

  React.useEffect(() => {
    if (!showSplash) {
      fadeAnim.setValue(0);
      slideAnim.setValue(50);
      logoScale.setValue(0.8);
      
      // Start animations when login form is shown
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 0,
          duration: 800,
          useNativeDriver: true,
        }),
        Animated.spring(logoScale, {
          toValue: 1,
          tension: 50,
          friction: 7,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [showSplash, fadeAnim, slideAnim, logoScale]);

  // Handle Authentication Success & Splash
  useEffect(() => {
    if (isAuthenticated) {
      setShowSplash(true);
      const timer = setTimeout(() => {
        setIsPasswordVisible(false); // Reset
        navigation.replace('MainDrawer');
      }, 3000); // 3 seconds splash
      return () => clearTimeout(timer);
    } else {
      setShowSplash(false);
    }
  }, [isAuthenticated, navigation]);

  // Show error alert when there's an error
  useEffect(() => {
    if (error && !versionMismatch) {
      Alert.alert('Error', error);
      dispatch(clearError());
    }
  }, [error, versionMismatch, dispatch]);

  const handleUpdate = () => {
    Linking.openURL('https://app.workorio.com/download');
  };

  const handleLogin = () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please enter both email and password');
      return;
    }
    dispatch(loginUser({ email, password }));
  };

  const handleForgotPassword = () => {
    Alert.alert('Forgot Password', 'Password reset functionality will be implemented here');
  };

  if (showSplash) {
    return (
      <View style={styles.splashContainer}>
        <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />
        <View style={styles.backgroundGradient}>
          <View style={styles.gradientCircle1} />
          <View style={styles.gradientCircle2} />
          <View style={styles.gradientCircle3} />
        </View>

        <Animated.View style={{ transform: [{ scale: logoScale }] }}>
          <View style={styles.logoContainer}>
            <Image source={Logo} style={styles.splashLogoImg} />
            <Text style={styles.logo}>Workorio</Text>
            <Text style={styles.tagline}>Built for modern teams & businesses</Text>
          </View>
        </Animated.View>
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-[#F7F9FF]">
      <StatusBar barStyle="dark-content" backgroundColor="#F7F9FF" />

      {/* Ambient Gradient Mesh + Subtle Dot Pattern (matches screenshot) */}
      <View className="absolute inset-0 overflow-hidden" pointerEvents="none">
        <View className="absolute -top-20 -left-20 w-80 h-80 rounded-full bg-blue-400/15" />
        <View className="absolute top-36 -right-24 w-72 h-72 rounded-full bg-purple-400/15" />
        <View className="absolute bottom-10 -left-20 w-64 h-64 rounded-full bg-indigo-400/10" />
        <View className="flex-1 flex-row flex-wrap justify-between px-4 pt-4 opacity-40">
          {Array.from({ length: 140 }).map((_, idx) => (
            <View key={idx} className="w-[2.5px] h-[2.5px] rounded-full bg-slate-400/60 mx-3 my-3" />
          ))}
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <View>
            {/* Top Header: Logo Left + Workspace Pill Right */}
            <View className="flex-row items-center justify-between mb-6">
              <Image source={BrandLogoBlack} className="w-32 h-8" resizeMode="contain" />
              <View className="flex-row items-center gap-1.5 px-3 py-1 rounded-full bg-white/90 border border-slate-200/80 shadow-sm">
                <View className="w-2 h-2 rounded-full bg-emerald-500" />
                <Text className="text-xs font-medium text-zinc-700">Workspace</Text>
              </View>
            </View>

            {/* Hero Section */}
            <Animated.View
              className="mb-6"
              style={{
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              }}
            >
              <View className="flex-row items-center self-start gap-2 px-3 py-1.5 rounded-full bg-white/95 border border-slate-200/90 mb-4 shadow-sm">
                <View className="w-3.5 h-3.5 rounded-full bg-blue-100 items-center justify-center">
                  <View className="w-1.5 h-1.5 rounded-full bg-brand-blue" />
                </View>
                <Text className="text-xs font-medium text-zinc-600">
                  Built for modern teams &amp; businesses
                </Text>
              </View>

              <Text className="text-[30px] font-bold leading-[36px] tracking-tight text-zinc-950 mb-2.5">
                Manage your business{'\n'}smarter.
              </Text>

              <Text className="text-[14px] leading-[21px] text-zinc-500">
                Welcome to Workorio. Track workforce, automate lead follow-ups, organize operations, and collaborate seamlessly in one place.
              </Text>
            </Animated.View>

            {/* Floating Frosted Glass Login Card */}
            <Animated.View
              className="bg-white/85 rounded-[24px] px-5 py-6 border border-white shadow-lg"
              style={{
                opacity: fadeAnim,
                transform: [{ translateY: slideAnim }],
              }}
            >
              <View className="flex-row items-center mb-1">
                <Text className="text-[25px] font-bold tracking-tight text-[#1D74F9]">Wel</Text>
                <Text className="text-[25px] font-bold tracking-tight text-[#7C3AED]">come </Text>
                <Text className="text-[25px] font-bold tracking-tight text-zinc-950">back</Text>
              </View>
              <Text className="text-[13.5px] text-zinc-500 mb-5">
                Sign in to your Workorio workspace.
              </Text>

              {/* Work Email Input */}
              <View className="mb-4">
                <Text className="text-[13px] font-semibold text-zinc-900 mb-1.5">Work email</Text>
                <View
                  className={`flex-row items-center h-[46px] bg-slate-100/80 rounded-xl px-3.5 border ${
                    focusedField === 'email' ? 'border-brand-blue bg-white' : 'border-slate-200/80'
                  }`}
                >
                  <TextInput
                    className="flex-1 text-[14px] text-zinc-950 py-0"
                    placeholder="you@company.com"
                    placeholderTextColor="#94A3B8"
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setFocusedField('email')}
                    onBlur={() => setFocusedField(null)}
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                  />
                </View>
              </View>

              {/* Password Input */}
              <View className="mb-4">
                <View className="flex-row justify-between items-center mb-1.5">
                  <Text className="text-[13px] font-semibold text-zinc-900">Password</Text>
                  <TouchableOpacity onPress={handleForgotPassword}>
                    <Text className="text-[12.5px] font-medium text-brand-blue">Forgot password?</Text>
                  </TouchableOpacity>
                </View>
                <View
                  className={`flex-row items-center h-[46px] bg-slate-100/80 rounded-xl px-3.5 border ${
                    focusedField === 'password' ? 'border-brand-blue bg-white' : 'border-slate-200/80'
                  }`}
                >
                  <TextInput
                    className="flex-1 text-[14px] text-zinc-950 py-0"
                    placeholder="Enter your password"
                    placeholderTextColor="#94A3B8"
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => setFocusedField('password')}
                    onBlur={() => setFocusedField(null)}
                    secureTextEntry={!isPasswordVisible}
                    autoCapitalize="none"
                    autoCorrect={false}
                  />
                  <TouchableOpacity
                    className="pl-2.5 py-1.5 justify-center items-center"
                    onPress={() => setIsPasswordVisible(!isPasswordVisible)}
                  >
                    <Ionicons
                      name={isPasswordVisible ? 'eye-off-outline' : 'eye-outline'}
                      size={18}
                      color="#94A3B8"
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Keep me signed in */}
              <TouchableOpacity
                className="flex-row items-center gap-2.5 mb-2"
                activeOpacity={0.75}
                onPress={() => setKeepSignedIn(!keepSignedIn)}
              >
                <View
                  className={`w-[18px] h-[18px] rounded-[5px] items-center justify-center border ${
                    keepSignedIn ? 'bg-brand-blue border-brand-blue' : 'bg-white border-zinc-300'
                  }`}
                >
                  {keepSignedIn && <Ionicons name="checkmark" size={12} color="#FFFFFF" />}
                </View>
                <Text className="text-[13px] text-zinc-600">Keep me signed in</Text>
              </TouchableOpacity>

              {/* Blue-to-Purple Gradient Submit Button */}
              <TouchableOpacity
                className="h-[48px] rounded-xl overflow-hidden flex-row items-center justify-center gap-2 mt-3 shadow-md"
                onPress={handleLogin}
                disabled={isLoading}
                activeOpacity={0.85}
              >
                <View className="absolute inset-0 flex-row" pointerEvents="none">
                  <View className={`flex-1 ${isLoading ? 'bg-zinc-400' : 'bg-[#1D74F9]'}`} />
                  <View className={`flex-1 ${isLoading ? 'bg-zinc-400' : 'bg-[#434AFA]'}`} />
                  <View className={`flex-1 ${isLoading ? 'bg-zinc-400' : 'bg-[#6D28D9]'}`} />
                  <View className={`flex-1 ${isLoading ? 'bg-zinc-400' : 'bg-[#8B5CF6]'}`} />
                  <View className={`flex-1 ${isLoading ? 'bg-zinc-400' : 'bg-[#A811F7]'}`} />
                </View>
                {isLoading ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <Text className="text-[15px] font-semibold text-white">Sign In</Text>
                    <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
                  </>
                )}
              </TouchableOpacity>
            </Animated.View>
          </View>

          {/* Trusted Integrations Strip */}
          <View className="mt-7 gap-2.5">
            <Text className="text-xs font-medium text-zinc-400">Integrated &amp; trusted with</Text>
            <View className="flex-row items-center justify-between pr-4">
              <View className="flex-row items-center gap-2">
                <Ionicons name="logo-whatsapp" size={20} color="#25D366" />
                <Text className="text-[14px] font-semibold text-zinc-800">Meta</Text>
              </View>
              <Image source={Msg91Logo} className="w-[62px] h-5 opacity-90" resizeMode="contain" />
              <Image source={OlaMapLogo} className="w-[76px] h-4" resizeMode="contain" />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Application Version Lock Overlay */}
      <Modal
          transparent={true}
          animationType="fade"
          visible={!!versionMismatch}
      >
          <View style={styles.modalOverlay}>
              <View style={styles.updateModal}>
                  <Ionicons name="cloud-download-outline" size={48} color="#4f46e5" />
                  <Text style={styles.updateTitle}>Upgrade Recommended</Text>
                  <Text style={styles.updateMsg}>
                      A vital system performance patch is available. Please update to the latest client revision.
                  </Text>
                  <TouchableOpacity
                      style={styles.updateBtn}
                      activeOpacity={0.85}
                      onPress={handleUpdate}
                  >
                      <Text style={styles.updateBtnTxt}>Download Revision</Text>
                  </TouchableOpacity>
              </View>
          </View>
      </Modal>
    </SafeAreaView>
  );
};

export default LoginScreen;
