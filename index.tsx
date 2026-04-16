import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  SafeAreaView,
  StatusBar,
  Modal,
  Dimensions,
  Alert,
  Image,
  ScrollView,
  ActivityIndicator,
  Animated,
  Easing,
  Platform,
  KeyboardAvoidingView,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { API_URL, OFFLINE_LOGIN } from '@/constants/Config';
import AsyncStorage from '@react-native-async-storage/async-storage';


const { width, height } = Dimensions.get('window');

export default function LoginScreen() {
  const router = useRouter();
  const { login, verify2FA, skip2FA, userData, isAuthReady } = useAuth();

  // Onboarding States
  const [showOnboarding, setShowOnboarding] = useState(false);
  const [onboardingStep, setOnboardingStep] = useState(1);
  const [isOnboardingChecked, setIsOnboardingChecked] = useState(false);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Validation States
  const [usernameError, setUsernameError] = useState('');
  const [passwordError, setPasswordError] = useState('');

  // Modal States
  const [modalVisible, setModalVisible] = useState(false);
  const [currentStep, setCurrentStep] = useState(1);
  const [isModalLoading, setIsModalLoading] = useState(false);
  const [twoFAModalVisible, setTwoFAModalVisible] = useState(false);
  const [totpCode, setTotpCode] = useState('');
  const [tempUserId, setTempUserId] = useState('');

  // --- Animation Refs ---
  const onboardingOpacity = useRef(new Animated.Value(1)).current;
  const splashLogoOpacity = useRef(new Animated.Value(0)).current;
  const splashLogoTranslateY = useRef(new Animated.Value(0)).current;
  const splashLogoScale = useRef(new Animated.Value(1.5)).current;
  const loginContentOpacity = useRef(new Animated.Value(0)).current;
  const loginFormTranslateY = useRef(new Animated.Value(50)).current;
  const loginLogoPulse = useRef(new Animated.Value(1)).current;
  const [isAnimating, setIsAnimating] = useState(false);
  const [isLoginLoading, setIsLoginLoading] = useState(false);
  
  // Transition Animation (Cinematic Entry)
  const [isTransitioning, setIsTransitioning] = useState(false);
  const transitionScale = useRef(new Animated.Value(2)).current; // Start even larger for zoom out effect
  const transitionOpacity = useRef(new Animated.Value(0)).current;

  const runTransition = (alreadyStarted = false) => {
    if (!alreadyStarted) setIsTransitioning(true);
    
    // Reset animation values
    transitionOpacity.setValue(0);
    transitionScale.setValue(3); // Start very large

    // Zoom Out then Zoom In sequence
    Animated.sequence([
      // 1. Fade in and Zoom out to normal size
      Animated.parallel([
        Animated.timing(transitionOpacity, { 
          toValue: 1, 
          duration: 500, 
          useNativeDriver: true,
          easing: Easing.out(Easing.quad)
        }),
        Animated.spring(transitionScale, { 
          toValue: 0.8, // Slightly smaller than normal for a good bounce effect
          friction: 6, 
          tension: 40, 
          useNativeDriver: true,
        })
      ]),
      // 2. Short pause
      Animated.delay(150),
      // 3. Fast Zoom in to fill the screen
      Animated.timing(transitionScale, {
        toValue: 25,
        duration: 400,
        useNativeDriver: true,
        easing: Easing.in(Easing.exp)
      })
    ]).start(() => {
      // Navigate once animation is fully complete
      setIsTransitioning(false);
      router.replace('/(tabs)/explore');
    });
  };

  // Timer State for OTP
  const [timer, setTimer] = useState(0); // in seconds
  const [resendDisabled, setResendDisabled] = useState(false);

  useEffect(() => {
    let interval: any;
    if (timer > 0) {
      interval = setInterval(() => {
        setTimer((prev) => prev - 1);
      }, 1000);
    } else if (timer === 0) {
      setResendDisabled(false);
    }
    return () => clearInterval(interval);
  }, [timer]);

  // Handle Onboarding only on Mount (Manual Refresh/Startup)
  useEffect(() => {
    checkOnboardingStatus();
    loadSavedCredentials();
  }, []);

  useEffect(() => {
    if (isAuthReady && userData) {
      router.replace('/(tabs)/explore');
    }

    // --- PROACTIVE RENDER WAKE-UP ---
    const wakeUpServer = async () => {
      try {
        console.log("Poking server to wake up Render...");
        await fetch(`${API_URL}/`, { method: 'GET' });
      } catch (e) {
        console.log("Server poke failed or still sleeping...");
      }
    };
    wakeUpServer();
  }, [isAuthReady, userData, router]);

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(loginLogoPulse, {
          toValue: 1.04,
          duration: 1400,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.quad),
        }),
        Animated.timing(loginLogoPulse, {
          toValue: 1,
          duration: 1400,
          useNativeDriver: true,
          easing: Easing.inOut(Easing.quad),
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, [loginLogoPulse]);


  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
  };

  // Input States
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [rePassword, setRePassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showRePassword, setShowRePassword] = useState(false);
  const [resendCount, setResendCount] = useState(0);

  const resetModal = () => {
    setCurrentStep(1);
    setEmail('');
    setOtp('');
    setNewPassword('');
    setRePassword('');
    setTimer(0);
    setIsModalLoading(false);
    setShowNewPassword(false);
    setShowRePassword(false);
    setResendCount(0);
  };

  // Clear all inputs when screen comes into focus
  useFocusEffect(
    React.useCallback(() => {
      setUsername('');
      setPassword('');
      setRememberMe(false);
      setShowPassword(false);
      setModalVisible(false);
      setTwoFAModalVisible(false);
      resetModal();
      setUsernameError('');
      setPasswordError('');
      setTimer(0);
    }, [])
  );

  const loadSavedCredentials = async () => {
    try {
      const savedRememberMe = await AsyncStorage.getItem('rememberMe');
      if (savedRememberMe === 'true') {
        const savedUsername = await AsyncStorage.getItem('savedUsername');
        const savedPassword = await AsyncStorage.getItem('savedPassword');
        if (savedUsername && savedPassword) {
          setUsername(savedUsername);
          setPassword(savedPassword);
          setRememberMe(true);
        }
      }
    } catch (error) {
      console.error('Error loading saved credentials:', error);
    }
  };

  const checkOnboardingStatus = async () => {
    try {
      const hasSeenOnboarding = await AsyncStorage.getItem('hasSeenOnboarding');
      if (hasSeenOnboarding === 'true') {
        // Already seen onboarding before — skip splash, show login directly
        setShowOnboarding(false);
        setIsAnimating(false);
        loginContentOpacity.setValue(1);
        loginFormTranslateY.setValue(0);
        splashLogoOpacity.setValue(0);
      } else {
        // First time / fresh install — show onboarding
        setShowOnboarding(true);
        setOnboardingStep(1);
      }
    } catch (error) {
      console.error('Error checking onboarding status:', error);
      setShowOnboarding(false);
    } finally {
      setIsOnboardingChecked(true);
    }
  };

  const handleOnboardingComplete = async () => {
    try {
      await AsyncStorage.setItem('hasSeenOnboarding', 'true');

      setIsAnimating(true);

      // 1. Start fading out onboarding content
      Animated.timing(onboardingOpacity, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
        easing: Easing.out(Easing.quad),
      }).start();

      // 2. Prepare Logo
      setTimeout(() => {
        splashLogoOpacity.setValue(0);
        splashLogoScale.setValue(1.8);
        splashLogoTranslateY.setValue(0);

        Animated.parallel([
          Animated.timing(splashLogoOpacity, {
            toValue: 1,
            duration: 400,
            useNativeDriver: true,
          }),
          Animated.spring(splashLogoScale, {
            toValue: 1.3,
            friction: 8,
            tension: 30,
            useNativeDriver: true,
          }),
        ]).start(() => {
          // 3. STREAMLINED MOVEMENT TO ACTUAL LOGO POSITION
          // Target Y Calculation: logoSection paddingTop(40) + logoImage height(110)/2 = 95 center
          // Splash Logo Center: height/2
          const targetTranslateY = 95 - (height / 2);
          const targetScale = 0.6; // 150 (login logo width) / 250 (splash logo width)

          Animated.parallel([
            Animated.timing(splashLogoTranslateY, {
              toValue: targetTranslateY,
              duration: 1200,
              useNativeDriver: true,
              easing: Easing.bezier(0.2, 0.8, 0.2, 1), // Fast start, very smooth landing
            }),
            Animated.timing(splashLogoScale, {
              toValue: targetScale,
              duration: 1200,
              useNativeDriver: true,
              easing: Easing.bezier(0.2, 0.8, 0.2, 1),
            }),
            // Reveal Login Form content around the logo
            Animated.sequence([
              Animated.delay(400),
              Animated.parallel([
                Animated.timing(loginContentOpacity, {
                  toValue: 1,
                  duration: 800,
                  useNativeDriver: true,
                }),
                Animated.timing(loginFormTranslateY, {
                  toValue: 0,
                  duration: 900,
                  useNativeDriver: true,
                  easing: Easing.out(Easing.cubic),
                }),
              ])
            ])
          ]).start(() => {
            setShowOnboarding(false);
            setIsAnimating(false);
          });
        });
      }, 100);

    } catch (error) {
      console.error('Error saving onboarding status:', error);
      setShowOnboarding(false);
    }
  };

  const renderOnboarding = () => {
    const onboardingData = [
      {
        id: 1,
        title: 'Welcome to Aruvi',
        description: 'Your all-in-one platform for seamless employee management and communication.',
        icon: 'people-circle-outline',
        useImage: true // Flag to use custom image
      },
      {
        id: 2,
        title: 'Easy Attendance',
        description: 'Mark your attendance and track your work hours with just a single tap.',
        icon: 'finger-print-outline',
        useImage: false
      },
      {
        id: 3,
        title: 'Manage Requests',
        description: 'Apply for leave, permission, and overtime easily from your mobile device.',
        icon: 'document-text-outline',
        useImage: false
      }
    ];

    const currentData = onboardingData[onboardingStep - 1];

    return (
      <View style={styles.onboardingContainer}>
        <LinearGradient
          colors={['#1A0F3E', '#2B1B5C', '#3D2A7A']}
          style={styles.gradientBackground}
        >
          <View style={styles.onboardingContent}>
            <View style={styles.onboardingImageContainer}>
              <View style={currentData.useImage ? styles.onboardingLogoCircle : styles.onboardingIconCircle}>
                {currentData.useImage ? (
                  <Image
                    source={require('../assets/images/image.png')}
                    style={styles.onboardingLogoImage}
                    resizeMode="contain"
                  />
                ) : (
                  <Ionicons name={currentData.icon as any} size={80} color="#FFF" />
                )}
              </View>
            </View>

            <Text style={styles.onboardingTitle}>{currentData.title}</Text>
            <Text style={styles.onboardingDescription}>{currentData.description}</Text>

            <View style={styles.dotsContainer}>
              {[1, 2, 3].map((step) => (
                <View
                  key={step}
                  style={[
                    styles.dot,
                    onboardingStep === step ? styles.activeDot : styles.inactiveDot
                  ]}
                />
              ))}
            </View>

            <TouchableOpacity
              style={styles.onboardingButton}
              onPress={() => {
                if (onboardingStep < 3) {
                  setOnboardingStep(prev => prev + 1);
                } else {
                  handleOnboardingComplete();
                }
              }}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={['#667EEA', '#764BA2']}
                style={styles.buttonGradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={styles.onboardingButtonText}>
                  {onboardingStep === 3 ? 'Get Started' : 'Next'}
                </Text>

              </LinearGradient>
            </TouchableOpacity>

            {onboardingStep < 3 && (
              <TouchableOpacity
                style={styles.skipLink}
                onPress={handleOnboardingComplete}
              >
                <Text style={styles.skipLinkText}>Skip</Text>
              </TouchableOpacity>
            )}
          </View>
        </LinearGradient>
      </View>
    );
  };

  const handleSendOtp = async () => {
    if (email.trim() === '') {
      Alert.alert('Error', 'Please enter your Email ID');
      return;
    }

    setIsModalLoading(true);
    try {
      const response = await fetch(`${API_URL}/forgot-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });

      const data = await response.json();

      if (response.ok) {
        Alert.alert('Success', 'Verification code sent to your email');
        setTimer(180); // 3 minutes
        setResendDisabled(true);
        setResendCount(prev => prev + 1);
        setCurrentStep(2);
      } else {
        Alert.alert('Error', data.detail || 'Failed to send OTP');
      }
    } catch (error) {
      if (!OFFLINE_LOGIN) {
        Alert.alert('Error', 'Network error: ' + (error instanceof Error ? error.message : 'Please try again.'));
      } else {
        Alert.alert('Success', 'Verification code sent (Offline Mode)');
        setTimer(180); // 3 minutes
        setResendDisabled(true);
        setResendCount(prev => prev + 1);
        setCurrentStep(2);
      }
    } finally {
      setIsModalLoading(false);
    }
  };

  const handleVerify = async () => {
    if (otp.trim() === '') {
      Alert.alert('Error', 'Please enter OTP');
      return;
    }

    setIsModalLoading(true);
    try {
      const response = await fetch(`${API_URL}/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otp.trim()
        }),
      });

      const data = await response.json();

      if (response.ok) {
        setCurrentStep(3);
      } else {
        Alert.alert('Error', data.detail || 'Invalid OTP');
      }
    } catch (error) {
      if (!OFFLINE_LOGIN) {
        Alert.alert('Error', 'Network error: ' + (error instanceof Error ? error.message : 'Please try again.'));
      } else {
        setCurrentStep(3);
      }
    } finally {
      setIsModalLoading(false);
    }
  };

  const handleConfirmPassword = async () => {
    if (newPassword === '' || rePassword === '') {
      Alert.alert('Error', 'Please fill all fields');
      return;
    }
    if (newPassword !== rePassword) {
      Alert.alert('Error', 'Passwords do not match');
      return;
    }

    setIsModalLoading(true);
    try {
      const response = await fetch(`${API_URL}/reset-password`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          otp: otp.trim(),
          new_password: newPassword
        }),
      });

      const data = await response.json();

      if (response.ok) {
        Alert.alert('Success', 'Password has been reset successfully! You can now login with your new password.');
        setModalVisible(false);
        resetModal();
      } else {
        Alert.alert('Error', data.detail || 'Failed to reset password');
      }
    } catch (error) {
      if (!OFFLINE_LOGIN) {
        Alert.alert('Error', 'Network error: ' + (error instanceof Error ? error.message : 'Please try again.'));
      } else {
        Alert.alert('Success', 'Password has been reset successfully! (Offline Mode)');
        setModalVisible(false);
        resetModal();
      }
    } finally {
      setIsModalLoading(false);
    }
  };

  const handleVerify2FA = async () => {
  if (totpCode.trim().length !== 6) {
    Alert.alert('Error', 'Please enter 6-digit Authenticator code');
    return;
  }

  setIsModalLoading(true);
  try {
    const result = await verify2FA(tempUserId, totpCode);
      if (result.success) {
        // Start transition FIRST to ensure it's rendering
        setIsTransitioning(true);
        // Small delay to ensure state update, then close modal
        setTimeout(() => {
          setTwoFAModalVisible(false);
          setTotpCode('');
          runTransition(true); // Signal it's already started
        }, 50);
      } else {
        Alert.alert('Error', result.msg || 'Invalid code');
      }
  } catch (error) {
    Alert.alert('Error', 'Network error');
  } finally {
    setIsModalLoading(false);
  }
};

  const closeModal = () => {
    setModalVisible(false);
    resetModal();
  };

  if (!isOnboardingChecked) {
    return (
      <SafeAreaView style={[styles.container, { backgroundColor: '#1A0F3E' }]}>
        <StatusBar barStyle="light-content" backgroundColor="#1A0F3E" />
        <LinearGradient
          colors={['#1A0F3E', '#2B1B5C', '#3D2A7A']}
          style={styles.gradientBackground}
        />
      </SafeAreaView>
    );
  }

  if (isAuthReady && userData) {
    return null;
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#1A0F3E" />


      <LinearGradient
        colors={['#1A0F3E', '#2B1B5C', '#3D2A7A']} // Requested Purple Gradient
        style={styles.gradientBackground}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        {/* SHARED TRANSITION LOGO (Only used during animation) */}
        {(showOnboarding || isAnimating) && (
          <Animated.View
            style={[
              styles.splashLogoContainer,
              {
                opacity: splashLogoOpacity,
                transform: [
                  { translateY: splashLogoTranslateY },
                  { scale: splashLogoScale }
                ]
              }
            ]}
          >
            <Image
              source={require('../assets/images/image.png')}
              style={styles.onboardingLogoImage}
              resizeMode="contain"
            />
          </Animated.View>
        )}

        {/* ONBOARDING LAYER */}
        {showOnboarding && (
          <Animated.View style={[styles.onboardingOverlay, { opacity: onboardingOpacity }]}>
            {renderOnboarding()}
          </Animated.View>
        )}

        {/* LOGIN LAYER */}
        {(!showOnboarding || isAnimating) && (
          <Animated.View style={{ flex: 1, opacity: isAnimating ? loginContentOpacity : 1 }}>
            <View
              style={{ flex: 1, justifyContent: 'space-between' }}
            >
              {/* Logo Section */}
              <Animated.View
                style={[
                  styles.logoSection,
                  isAnimating && { opacity: 0 },
                  { transform: [{ scale: loginLogoPulse }] }
                ]}
              >
                <Image
                  source={require('../assets/images/image.png')}
                  style={styles.logoImage}
                  resizeMode="contain"
                />
                <Text style={styles.welcomeText}>ARUVI</Text>
                <Text style={styles.subtitleText}>Welcome to Aruvi</Text>
              </Animated.View>

              {/* Form Card */}
              <Animated.View
                style={[
                  styles.formCard,
                  isAnimating && { transform: [{ translateY: loginFormTranslateY }] }
                ]}
              >
                {/* Decorative Elements */}
                <View style={styles.decorativeTop} />
                <View style={styles.decorativeBottom} />

                {/* Username Field */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>USERNAME</Text>
                  <View style={styles.inputWrapper}>
                    <View style={styles.iconContainer}>
                      <Text style={styles.inputIcon}>👤</Text>
                    </View>
                      <TextInput
                        style={styles.input}
                        placeholder="Enter your username"
                        placeholderTextColor="#A0A0A0"
                        value={username}
                        onChangeText={(text) => {
                          const cleanedText = text.replace(/^\s+/, '');
                          setUsername(cleanedText);
                          setUsernameError('');
                        }}
                        autoCapitalize="none"
                        editable={!isLoginLoading}
                      />
                  </View>
                  {usernameError ? <Text style={styles.errorText}>{usernameError}</Text> : null}
                </View>

                {/* Password Field */}
                <View style={styles.inputGroup}>
                  <Text style={styles.label}>PASSWORD</Text>
                  <View style={styles.inputWrapper}>
                    <View style={styles.iconContainer}>
                      <Ionicons name="lock-closed" size={20} color="#666" />
                    </View>
                    <TextInput
                      style={styles.input}
                      placeholder="Enter your password"
                      placeholderTextColor="#A0A0A0"
                      value={password}
                      maxLength={32}
                      onChangeText={(text) => {
                        const cleanedText = text.replace(/^\s+/, '');
                        setPassword(cleanedText);
                        setPasswordError('');
                      }}
                      secureTextEntry={!showPassword}
                      autoCapitalize="none"
                      editable={!isLoginLoading}
                    />
                    <TouchableOpacity
                      onPress={() => setShowPassword(!showPassword)}
                      style={styles.eyeButton}
                      disabled={isLoginLoading}
                    >
                      <Ionicons
                        name={showPassword ? 'eye' : 'eye-off'}
                        size={18}
                        color="#666"
                      />
                    </TouchableOpacity>
                  </View>
                  {passwordError ? <Text style={styles.errorText}>{passwordError}</Text> : null}
                </View>

                {/* Remember Me & Forgot Password */}
                <View style={styles.optionsRow}>
                  <TouchableOpacity
                    style={styles.rememberMeContainer}
                    onPress={() => setRememberMe(!rememberMe)}
                    activeOpacity={0.7}
                  >
                    <View style={[styles.checkbox, rememberMe && styles.checkboxActive]}>
                      {rememberMe && <Text style={styles.checkmark}>✓</Text>}
                    </View>
                    <Text style={styles.rememberMeText}>Remember Me</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => setModalVisible(true)}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.forgotPassword}>Forgot Password?</Text>
                  </TouchableOpacity>
                </View>

                {/* Sign In Button */}
                <TouchableOpacity
                  style={[styles.signInButtonWrapper, isLoginLoading && { opacity: 0.7 }]}
                  disabled={isLoginLoading}
                  onPress={async () => {
                    if (isLoginLoading) return;
                    setUsernameError('');
                    setPasswordError('');
                    let valid = true;
                    if (username.trim() === '') {
                      setUsernameError('Please enter username');
                      valid = false;
                    }
                    if (password.trim() === '') {
                      setPasswordError('Please enter password');
                      valid = false;
                    }
                    if (!valid) return;

                    setIsLoginLoading(true);
                    try {
                      console.log("Attempting login for:", username.trim());
                      const result = await login(username, password);
                      console.log("Login result:", result);

                      if (result.success) {
                        try {
                          if (rememberMe) {
                            await AsyncStorage.setItem('rememberMe', 'true');
                            await AsyncStorage.setItem('savedUsername', username);
                            await AsyncStorage.setItem('savedPassword', password);
                          } else {
                            await AsyncStorage.setItem('rememberMe', 'false');
                            await AsyncStorage.removeItem('savedUsername');
                            await AsyncStorage.removeItem('savedPassword');
                          }
                        } catch (e) { }

                        if (result.requires_2fa) {
                          setTempUserId(result.user_id || username);
                          setTotpCode('');
                          setTwoFAModalVisible(true);
                        } else {
                          console.log("Login success, triggering transition to explore...");
                          runTransition();
                        }
                      } else {
                        const msg = result.msg || 'Login failed';
                        console.log("Login FAILED message:", msg);

                        if (msg.includes('Timeout') || msg.includes('timeout') || msg.includes('connection') || msg.includes('Network error')) {
                          Alert.alert('Network/Database Error', msg || 'The server or database is taking too long to respond. \n\nPlease wait 30 seconds and try again.', [{ text: 'OK' }]);
                        } else if (msg.includes('Server is waking up') || msg.includes('server is waking up')) {
                          Alert.alert('Server Waking Up', 'The server or database is still starting up. Please wait 30 seconds and try again.', [{ text: 'OK' }]);
                        } else if (msg.toLowerCase().includes('username') || msg.toLowerCase().includes('invalid username')) {
                          setUsernameError(msg);
                        } else if (msg.toLowerCase().includes('password') || msg.toLowerCase().includes('invalid password')) {
                          setPasswordError(msg);
                        } else {
                          Alert.alert('Login Failed', msg);
                        }
                      }
                    } catch (err) {
                      console.error("Login component error:", err);
                      Alert.alert('Connection Error', 'Could not reach the server. High latency detected. Please try again in 30 seconds.');
                    } finally {
                      setIsLoginLoading(false);
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={['#6366F1', '#8B5CF6']} // More vibrant indigo-violet
                    style={styles.signInButton}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                  >
                    {isLoginLoading ? (
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <ActivityIndicator color="#FFF" style={{ marginRight: 10 }} />
                        <Text style={styles.signInText}>SIGNING IN...</Text>
                      </View>
                    ) : (
                      <Text style={styles.signInText}>SIGN IN</Text>
                    )}
                  </LinearGradient>
                </TouchableOpacity>

                {/* Sign Up Link */}
                <View style={styles.signUpLinkContainer}>
                  <Text style={styles.signUpPromptText}>Don't have an account? </Text>
                  <TouchableOpacity
                    onPress={() => Alert.alert('Sign Up', 'Sign up functionality')}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.signUpLinkText}>Sign Up</Text>
                  </TouchableOpacity>
                </View>
              </Animated.View>

              {/* Added Footer Section to match theme */}
              <View style={styles.footerSection}>
                <Text style={styles.footerText}>© 2026 Ilan Tech Solutions. All rights reserved.</Text>
              </View>
            </View>
          </Animated.View>
        )}
      </LinearGradient>

      {/* Enhanced Modal - Smaller Size */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={modalVisible}
        onRequestClose={closeModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>

            {/* Modal Header with Gradient */}
            <LinearGradient
              colors={['#667EEA', '#764BA2']}
              style={styles.modalHeader}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={styles.modalTitle}>Reset Password</Text>
              <TouchableOpacity onPress={closeModal} style={styles.closeButton}>
                <Text style={styles.closeButtonText}>✕</Text>
              </TouchableOpacity>
            </LinearGradient>

            {/* Step Indicator */}
            <View style={styles.stepIndicator}>
              <View style={[styles.stepDot, currentStep >= 1 && styles.stepDotActive]}>
                <Text style={styles.stepNumber}>1</Text>
              </View>
              <View style={[styles.stepLine, currentStep >= 2 && styles.stepLineActive]} />
              <View style={[styles.stepDot, currentStep >= 2 && styles.stepDotActive]}>
                <Text style={styles.stepNumber}>2</Text>
              </View>
              <View style={[styles.stepLine, currentStep >= 3 && styles.stepLineActive]} />
              <View style={[styles.stepDot, currentStep >= 3 && styles.stepDotActive]}>
                <Text style={styles.stepNumber}>3</Text>
              </View>
            </View>

            {/* Modal Content */}
            <ScrollView style={styles.modalContent} showsVerticalScrollIndicator={false}>

              {/* STEP 1: EMAIL INPUT */}
              {currentStep === 1 && (
                <View style={styles.stepContainer}>
                  <Text style={styles.stepTitle}>Enter Your Email</Text>
                  <Text style={styles.stepDescription}>
                    We'll send you a verification code
                  </Text>

                  <View style={styles.modalInputWrapper}>
                    <TextInput
                      style={styles.modalInput}
                      placeholder="your.email@example.com"
                      placeholderTextColor="#999"
                      value={email}
                      onChangeText={(text) => setEmail(text.replace(/^\s+/, ''))}
                      keyboardType="email-address"
                      autoCapitalize="none"
                    />
                  </View>

                  <TouchableOpacity
                    style={styles.actionButtonWrapper}
                    onPress={handleSendOtp}
                    activeOpacity={0.8}
                  >
                    <LinearGradient
                      colors={['#56CCF2', '#2F80ED']}
                      style={styles.actionButton}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                    >
                      {isModalLoading ? (
                        <ActivityIndicator color="#FFF" />
                      ) : (
                        <Text style={styles.actionButtonText}>Send OTP</Text>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              )}

              {/* STEP 2: OTP INPUT */}
              {currentStep === 2 && (
                <View style={styles.stepContainer}>
                  <Text style={styles.stepTitle}>🔐 Verify OTP</Text>
                  <Text style={styles.stepDescription}>
                    Enter the 6-digit code sent to {email}
                  </Text>

                  <View style={styles.modalInputWrapper}>
                    <TextInput
                      style={[styles.modalInput, styles.disabledInput]}
                      value={email}
                      editable={false}
                    />
                    <TouchableOpacity style={styles.editButton} onPress={() => setCurrentStep(1)}>
                      <Text style={styles.editButtonText}>✏️</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.modalInputWrapper}>
                    <TextInput
                      style={styles.modalInput}
                      placeholder="Enter 6-digit OTP"
                      placeholderTextColor="#999"
                      value={otp}
                      onChangeText={setOtp}
                      keyboardType="number-pad"
                      maxLength={6}
                    />
                  </View>


                  <View style={styles.timerContainer}>
                    {timer > 0 ? (
                      <Text style={styles.timerText}>Code expires in: {formatTimer(timer)}</Text>
                    ) : (
                      <Text style={[styles.timerText, { color: '#FF4D4D' }]}>Code expired. Please resend.</Text>
                    )}
                  </View>

                  <TouchableOpacity
                    style={[styles.actionButtonWrapper, timer === 0 && styles.disabledButton]}
                    onPress={handleVerify}
                    activeOpacity={0.8}
                    disabled={timer === 0}
                  >
                    <LinearGradient
                      colors={timer > 0 ? ['#56CCF2', '#2F80ED'] : ['#CCC', '#999']}
                      style={styles.actionButton}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                    >
                      {isModalLoading ? (
                        <ActivityIndicator color="#FFF" />
                      ) : (
                        <Text style={styles.actionButtonText}>Verify Code</Text>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>

                  {resendCount < 2 && (
                    <View style={styles.resendContainer}>
                      <Text style={styles.resendText}>Didn't receive the code? </Text>
                      <TouchableOpacity onPress={handleSendOtp} disabled={timer > 0}>
                        <Text style={[styles.resendLink, { opacity: timer > 0 ? 0.5 : 1 }]}>
                          Resend OTP
                        </Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              )}

              {/* STEP 3: NEW PASSWORD */}
              {currentStep === 3 && (
                <View style={styles.stepContainer}>
                  <Text style={styles.stepTitle}>Create New Password</Text>
                  <Text style={styles.stepDescription}>
                    Choose a strong password
                  </Text>

                  <View style={styles.modalInputWrapper}>
                    <TextInput
                      style={styles.modalInput}
                      placeholder="New Password"
                      placeholderTextColor="#999"
                      secureTextEntry={!showNewPassword}
                      value={newPassword}
                      maxLength={32}
                      onChangeText={(text) => setNewPassword(text.replace(/^\s+/, ''))}
                    />
                    <TouchableOpacity
                      onPress={() => setShowNewPassword(!showNewPassword)}
                      style={styles.modalEyeButton}
                    >
                      <Ionicons
                        name={showNewPassword ? 'eye' : 'eye-off'}
                        size={18}
                        color="#666"
                      />
                    </TouchableOpacity>
                  </View>

                  <View style={styles.modalInputWrapper}>
                    <TextInput
                      style={styles.modalInput}
                      placeholder="Confirm New Password"
                      placeholderTextColor="#999"
                      secureTextEntry={!showRePassword}
                      value={rePassword}
                      maxLength={32}
                      onChangeText={(text) => setRePassword(text.replace(/^\s+/, ''))}
                    />
                    <TouchableOpacity
                      onPress={() => setShowRePassword(!showRePassword)}
                      style={styles.modalEyeButton}
                    >
                      <Ionicons
                        name={showRePassword ? 'eye' : 'eye-off'}
                        size={18}
                        color="#666"
                      />
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    style={styles.actionButtonWrapper}
                    onPress={handleConfirmPassword}
                    activeOpacity={0.8}
                  >
                    <LinearGradient
                      colors={['#56CCF2', '#2F80ED']}
                      style={styles.actionButton}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                    >
                      {isModalLoading ? (
                        <ActivityIndicator color="#FFF" />
                      ) : (
                        <Text style={styles.actionButtonText}>Reset Password</Text>
                      )}
                    </LinearGradient>
                  </TouchableOpacity>
                </View>
              )}

            </ScrollView>

          </View>
        </View>
      </Modal>

      {/* 2FA AUTHENTICATOR MODAL - PREMIUM REDESIGN */}
      <Modal
        animationType="slide"
        transparent={true}
        visible={twoFAModalVisible}
        onRequestClose={() => setTwoFAModalVisible(false)}
      >
        <View style={styles.bottomModalOverlay}>
          <View style={[styles.bottomModalContainer, styles.glassContainer]}>
            {/* Header with Icon */}
            <LinearGradient
              colors={['#4facfe', '#00f2fe']}
              style={styles.premiumHeader}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <View style={styles.headerIconWrapper}>
                <Ionicons name="shield-checkmark" size={30} color="#FFF" />
              </View>
              <Text style={styles.premiumTitle}>Two-Step Verification</Text>
              <TouchableOpacity
                onPress={() => setTwoFAModalVisible(false)}
                style={styles.premiumCloseBtn}
              >
                <Ionicons name="close" size={24} color="#FFF" />
              </TouchableOpacity>
            </LinearGradient>

            <View style={styles.premiumContent}>
              <Text style={styles.premiumSubtitle}>
                Enter the security code from your Authenticator app
              </Text>

              {/* OTP Input Fields Wrapper */}
              <View style={styles.otpInputGroup}>
                <TextInput
                  style={styles.premiumOtpInput}
                  placeholder="_ _ _ _ _ _"
                  placeholderTextColor="rgba(0,0,0,0.15)"
                  value={totpCode}
                  onChangeText={(val) => setTotpCode(val.replace(/[^0-9]/g, ''))}
                  keyboardType="number-pad"
                  maxLength={6}
                  autoFocus={true}
                />
              </View>

              <View style={styles.infoBox}>
                <Ionicons name="information-circle-outline" size={16} color="#666" />
                <Text style={styles.infoText}>
                  This code changes every 30 seconds
                </Text>
              </View>

              <TouchableOpacity
                style={styles.premiumActionBtn}
                onPress={handleVerify2FA}
                activeOpacity={0.8}
              >
                <LinearGradient
                  colors={['#667EEA', '#764BA2']}
                  style={styles.premiumBtnGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  {isModalLoading ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <>
                      <Text style={styles.premiumBtnText}>VERIFY & ACCESS</Text>
                      <Ionicons name="arrow-forward" size={18} color="#FFF" style={{ marginLeft: 8 }} />
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>

              {/* Skip Now Button */}
              <TouchableOpacity
                style={styles.skipButton}
                onPress={() => {
                  setTwoFAModalVisible(false);
                  setTotpCode('');
                  skip2FA();
                  runTransition();
                }}
                activeOpacity={0.7}
              >
                <Text style={styles.skipButtonText}>Skip Now</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* TRANSITION OVERLAY (ITS Logo Zoom) - PLACED AT THE VERY END TO BE ON TOP */}
      {isTransitioning && (
          <View style={styles.transitionContainer}>
            <Animated.View style={{
              opacity: transitionOpacity,
              transform: [{ scale: transitionScale }]
            }}>
               <Image
                  source={require('../assets/images/image.png')}
                  style={styles.transitionLogo}
                  resizeMode="contain"
                />
            </Animated.View>
          </View>
        )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  onboardingOverlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 10,
  },
  splashLogoContainer: {
    position: 'absolute',
    top: height / 2 - 100, // Center roughly
    left: width / 2 - 125, // Center based on width 250
    zIndex: 100,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerContainer: {
    marginVertical: 10,
    alignItems: 'center',
  },
  timerText: {
    color: '#2F80ED',
    fontSize: 14,
    fontWeight: '600',
  },
  disabledButton: {
    opacity: 0.6,
  },
  resendContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: 20,
  },
  resendText: {
    color: '#666',
    fontSize: 14,
  },
  resendLink: {
    color: '#2F80ED',
    fontSize: 14,
    fontWeight: 'bold',
  },
  container: {
    flex: 1,
  },
  gradientBackground: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 20,
  },
  logoSection: {
    alignItems: 'center',
    paddingTop: height * 0.08,
    paddingBottom: height * 0.03,
  },
  logoImage: {
    width: width * 0.82,
    height: height * 0.18,
    marginBottom: 5,
  },
  welcomeText: {
    fontSize: width * 0.08,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 5,
    textShadowColor: 'rgba(0, 0, 0, 0.3)',
    textShadowOffset: { width: 0, height: 2 },
    textShadowRadius: 4,
  },
  subtitleText: {
    fontSize: width * 0.04,
    color: 'rgba(255, 255, 255, 0.8)',
    fontWeight: '400',
  },
  formCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 35,
    paddingHorizontal: width * 0.08,
    paddingTop: height * 0.04,
    paddingBottom: height * 0.02,
    marginHorizontal: width * 0.05,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
    position: 'relative',
    overflow: 'hidden',
  },
  decorativeTop: {
    position: 'absolute',
    top: -50,
    right: -50,
    width: 150,
    height: 150,
    borderRadius: 75,
    backgroundColor: 'rgba(102, 126, 234, 0.1)',
  },
  decorativeBottom: {
    position: 'absolute',
    bottom: -30,
    left: -30,
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(118, 75, 162, 0.1)',
  },
  inputGroup: {
    marginBottom: 20,
  },
  label: {
    fontSize: 18, // Increased for prominence
    fontWeight: '800', // Bolder
    color: '#334155',
    marginBottom: 12,
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    overflow: 'hidden',
    height: Platform.OS === 'ios' ? 65 : 60,
  },
  iconContainer: {
    width: 60,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    height: '100%',
    borderRightWidth: 1.5,
    borderRightColor: '#E2E8F0',
  },
  inputIcon: {
    fontSize: 24,
  },
  input: {
    flex: 1,
    paddingHorizontal: 20,
    paddingVertical: 0,
    fontSize: 18,
    color: '#1E293B',
    height: '100%',
    fontWeight: '500',
  },

  eyeButton: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    paddingHorizontal: 15,
    justifyContent: 'center',
    height: '100%',
    zIndex: 10,
  },
  eyeIcon: {
    fontSize: 22,
    opacity: 0.5,
  },
  optionsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
    marginTop: 5,
  },
  rememberMeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  checkbox: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderColor: '#6366F1',
    borderRadius: 8,
    marginRight: 10,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkboxActive: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
  rememberMeText: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '600',
  },
  forgotPassword: {
    fontSize: 14,
    color: '#6366F1',
    fontWeight: '700',
  },
  // Full Width Sign In Button
  signInButtonWrapper: {
    width: '100%',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 30,
    shadowColor: '#6366F1',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  signInButton: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 20,
  },
  signInText: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: 2,
  },
  // Sign Up Link Below Button
  signUpLinkContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    paddingBottom: 20,
  },
  signUpPromptText: {
    fontSize: 15,
    color: '#64748B',
    fontWeight: '500',
  },
  signUpLinkText: {
    fontSize: 15,
    color: '#6366F1',
    fontWeight: '800',
    textDecorationLine: 'underline',
  },
  footerSection: {
    paddingVertical: 30,
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.2)', // Darker overlay for footer area
  },
  footerText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '600',
    letterSpacing: 0.5,
  },

  // Modal Styles - SMALLER SIZE
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContainer: {
    width: width * 0.92,  // Increased from 0.85
    maxHeight: height * 0.65,  // Reduced from 0.8
    backgroundColor: '#FFFFFF',
    borderRadius: 20,  // Slightly smaller radius
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,  // Reduced from 20
    paddingHorizontal: 20,
    position: 'relative',
  },
  modalTitle: {
    fontSize: 20,  // Reduced from 22
    fontWeight: '800',
    color: '#FFFFFF',
  },
  bottomModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
    justifyContent: 'flex-end',
  },
  bottomModalContainer: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 35,
    borderTopRightRadius: 35,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -10 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 20,
    paddingBottom: 20,
  },
  closeButton: {
    position: 'absolute',
    right: 15,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    width: 28,  // Reduced from 32
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: {
    color: '#FFF',
    fontSize: 18,  // Reduced from 20
    fontWeight: 'bold',
  },
  stepIndicator: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 15,  // Reduced from 20
    paddingHorizontal: 20,
    backgroundColor: '#F8F9FA',
  },
  stepDot: {
    width: 32,  // Reduced from 36
    height: 32,
    borderRadius: 16,
    backgroundColor: '#E0E0E0',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
  stepDotActive: {
    backgroundColor: '#667EEA',
  },
  stepNumber: {
    color: '#FFFFFF',
    fontSize: 13,  // Reduced from 14
    fontWeight: 'bold',
  },
  stepLine: {
    width: 25,  // Reduced from 40
    height: 3,
    backgroundColor: '#E0E0E0',
  },
  stepLineActive: {
    backgroundColor: '#667EEA',
  },
  modalContent: {
    padding: 18,  // Increased from 10 for better spacing
  },
  stepContainer: {
    alignItems: 'center',
  },
  stepTitle: {
    fontSize: 17,  // Reduced from 18
    fontWeight: '700',
    color: '#2B1B5C',
    marginBottom: 8,  // Reduced from 10
    textAlign: 'center',
  },
  stepDescription: {
    fontSize: 13,  // Reduced from 14
    color: '#666',
    textAlign: 'center',
    marginBottom: 12,  // Reduced from 25
    lineHeight: 16,  // Reduced from 20
  },
  modalInputWrapper: {
    width: '100%',
    marginBottom: 10,  // Reduced from 15
    position: 'relative',
  },
  modalInput: {
    backgroundColor: '#F8F9FA',
    borderRadius: 12,
    paddingHorizontal: 12,  // Reduced from 18
    paddingVertical: 12,  // Reduced from 16
    fontSize: 12,  // Reduced from 15
    color: '#000',
    borderWidth: 2,
    borderColor: '#E8E8E8',
  },
  disabledInput: {
    backgroundColor: '#F0F0F0',
    color: '#666',
  },
  modalEyeButton: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    paddingHorizontal: 12,
    justifyContent: 'center',
    height: '100%',
    zIndex: 10,
  },
  editButton: {
    position: 'absolute',
    right: 12,
    top: 14,
    backgroundColor: '#667eea00',
    paddingHorizontal: -20,
    paddingVertical: 6,
    borderRadius: 8,
  },
  editButtonText: {
    fontSize: 16,
  },
  actionButtonWrapper: {
    width: '60%',
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 2,  // Reduced from 10
    shadowColor: '#56CCF2',
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  actionButton: {
    paddingVertical: 10,  // Reduced from 16
    alignItems: 'center',
  },
  actionButtonText: {
    color: '#FFFFFF',
    fontSize: 12,  // Reduced from 16
    fontWeight: '800',
    letterSpacing: 1,
  },
  // Premium 2FA Styles
  glassContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.4)',
  },
  premiumHeader: {
    paddingTop: 20,
    paddingBottom: 20,
    alignItems: 'center',
    position: 'relative',
    borderBottomLeftRadius: 25,
    borderBottomRightRadius: 25,
  },
  headerIconWrapper: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.4)',
  },
  premiumTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFF',
    letterSpacing: 0.5,
  },
  premiumCloseBtn: {
    position: 'absolute',
    top: 15,
    right: 15,
    padding: 5,
  },
  premiumContent: {
    padding: 20,
    paddingTop: 15,
    alignItems: 'center',
  },
  premiumSubtitle: {
    fontSize: 13,
    color: '#666',
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
  },
  otpInputGroup: {
    width: '100%',
    marginBottom: 15,
  },
  premiumOtpInput: {
    backgroundColor: '#F0F4F8',
    borderRadius: 15,
    paddingVertical: 12,
    fontSize: 24,
    textAlign: 'center',
    color: '#2B1B5C',
    fontWeight: '700',
    letterSpacing: 10,
    borderWidth: 2,
    borderColor: '#D1D9E6',
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8F9FA',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 15,
    marginBottom: 20,
  },
  infoText: {
    fontSize: 11,
    color: '#666',
    marginLeft: 6,
    fontWeight: '500',
  },
  premiumActionBtn: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#667EEA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 4,
  },
  premiumBtnGradient: {
    flexDirection: 'row',
    paddingVertical: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  premiumBtnText: {
    color: '#FFF',
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: 1,
  },
  errorText: {
    color: '#FF3B30',
    fontSize: 12,
    marginTop: 5,
    marginLeft: 5,
    fontWeight: '500',
  },
  skipButton: {
    marginTop: 15,
    paddingVertical: 8,
    paddingHorizontal: 20,
    borderRadius: 20,
    backgroundColor: '#F0F4F8',
  },
  skipButtonText: {
    color: '#764BA2',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  // Onboarding Styles
  onboardingContainer: {
    flex: 1,
  },
  onboardingContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 30,
  },
  onboardingImageContainer: {
    marginBottom: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  onboardingIconCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    shadowColor: '#667EEA',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 15,
  },
  onboardingLogoCircle: {
    marginBottom: 20,
    // Similar simplified styling for the logo container
    justifyContent: 'center',
    alignItems: 'center',
  },
  onboardingLogoImage: {
    width: 250,
    height: 200,
  },
  onboardingTitle: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 15,
    textAlign: 'center',
    letterSpacing: 0.5,
  },
  onboardingDescription: {
    fontSize: 16,
    color: 'rgba(255, 255, 255, 0.7)',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 50,
  },
  dotsContainer: {
    flexDirection: 'row',
    marginBottom: 40,
  },
  dot: {
    height: 8,
    borderRadius: 4,
    marginHorizontal: 4,
  },
  activeDot: {
    width: 24,
    backgroundColor: '#667EEA',
  },
  inactiveDot: {
    width: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  onboardingButton: {
    width: '100%',
    borderRadius: 15,
    overflow: 'hidden',
    shadowColor: '#667EEA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
    marginBottom: 20,
  },
  buttonGradient: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 16,
  },
  onboardingButtonText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 1,
  },
  skipLink: {
    padding: 10,
  },
  skipLinkText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: 14,
    fontWeight: '500',
  },
  // Transition Overlay Styles
  transitionContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#1A0F3E',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 9999,
  },
  transitionLogo: {
    width: width * 0.7,
    height: 250,
    maxWidth: 300,
    maxHeight: 250,
  },
});
