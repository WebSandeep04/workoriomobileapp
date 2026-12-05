import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  splashContainer: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  backgroundGradient: {
    ...StyleSheet.absoluteFillObject,
    overflow: 'hidden',
  },
  gradientCircle1: {
    position: 'absolute',
    top: -110,
    right: -90,
    width: 280,
    height: 280,
    borderRadius: 140,
    backgroundColor: 'rgba(29, 116, 249, 0.06)',
  },
  gradientCircle2: {
    position: 'absolute',
    top: 220,
    left: -100,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(192, 8, 249, 0.04)',
  },
  gradientCircle3: {
    position: 'absolute',
    bottom: -80,
    right: -60,
    width: 220,
    height: 220,
    borderRadius: 110,
    backgroundColor: 'rgba(67, 74, 250, 0.05)',
  },
  keyboardView: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingVertical: 24,
    justifyContent: 'center',
  },
  cleanLoginCard: {
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 20,
    elevation: 4,
  },

  // Top Header (matches .top-header in login.html)
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandLogoImg: {
    width: 132,
    height: 36,
    resizeMode: 'contain',
  },

  // Hero Section (matches .left-col in login.html)
  heroSection: {
    marginBottom: 22,
  },
  pillBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 8,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 9999,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E4E4E7',
    marginBottom: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  pillDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: '#1D74F9',
  },
  pillText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#52525B',
  },
  headlineText: {
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 34,
    letterSpacing: -0.6,
    color: '#09090B',
    marginBottom: 8,
  },
  descriptionText: {
    fontSize: 13.5,
    lineHeight: 20,
    color: '#71717A',
  },

  // Floating Login Card (matches .login-card in login.html)
  loginCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    paddingHorizontal: 22,
    paddingVertical: 26,
    borderWidth: 1,
    borderColor: '#E4E4E7',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.07,
    shadowRadius: 24,
    elevation: 6,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  cardTitleAccent: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: '#1D74F9',
  },
  cardTitleMain: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.4,
    color: '#09090B',
  },
  cardSubtitle: {
    fontSize: 13.5,
    color: '#71717A',
    marginBottom: 22,
  },

  // Inputs (matches .custom-input in login.css)
  inputContainer: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#18181B',
    marginBottom: 6,
  },
  inputLabelNoMargin: {
    fontSize: 13,
    fontWeight: '600',
    color: '#18181B',
  },
  linkForgot: {
    fontSize: 12.5,
    color: '#1D74F9',
    fontWeight: '500',
  },
  inputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 42,
    backgroundColor: 'rgba(255, 255, 255, 0.9)',
    borderRadius: 10,
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: '#E4E7EC',
  },
  inputWrapperFocused: {
    borderColor: '#1D74F9',
  },
  textInput: {
    flex: 1,
    fontSize: 13.5,
    color: '#09090B',
    paddingVertical: 0,
  },
  eyeButton: {
    paddingLeft: 10,
    paddingVertical: 6,
    justifyContent: 'center',
    alignItems: 'center',
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  checkBox: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: 1.5,
    borderColor: '#D4D4D8',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFFFF',
  },
  checkBoxChecked: {
    backgroundColor: '#1D74F9',
    borderColor: '#1D74F9',
  },
  checkLabel: {
    fontSize: 13,
    color: '#52525B',
  },

  // Submit Button (matches .btn-submit / .btn-primary in mobile-app.css)
  loginButton: {
    height: 44,
    backgroundColor: '#1D74F9',
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    shadowColor: '#1D74F9',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.28,
    shadowRadius: 12,
    elevation: 4,
  },
  loginButtonDisabled: {
    backgroundColor: '#A1A1AA',
    shadowOpacity: 0,
    elevation: 0,
  },
  loginButtonText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },

  // Trusted Integrations Footer (matches .trusted-section in login.html)
  trustedSection: {
    marginTop: 24,
    alignItems: 'center',
    gap: 10,
  },
  trustedTitle: {
    fontSize: 12,
    color: '#A1A1AA',
    fontWeight: '500',
  },
  partnerChips: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 20,
    flexWrap: 'wrap',
  },
  partnerLogoItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  partnerMetaText: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#27272A',
  },
  partnerImgMsg91: {
    width: 68,
    height: 20,
    resizeMode: 'contain',
  },
  partnerImgOla: {
    width: 72,
    height: 16,
    resizeMode: 'contain',
  },

  // Splash
  logoContainer: {
    alignItems: 'center',
  },
  splashLogoImg: {
    width: 110,
    height: 110,
    resizeMode: 'contain',
    marginBottom: 16,
  },
  logo: {
    fontSize: 30,
    fontWeight: '700',
    color: '#09090B',
    marginBottom: 6,
    letterSpacing: -0.5,
  },
  tagline: {
    fontSize: 14,
    color: '#71717A',
    fontWeight: '500',
  },

  // Version Lock Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  updateModal: {
    width: '100%',
    maxWidth: 340,
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#E4E4E7',
    padding: 24,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
  },
  updateTitle: {
    fontSize: 18,
    fontWeight: '700',
    marginTop: 16,
    color: '#09090B',
  },
  updateMsg: {
    fontSize: 13,
    color: '#71717A',
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 24,
    lineHeight: 19,
  },
  updateBtn: {
    backgroundColor: '#434AFA',
    paddingVertical: 12,
    paddingHorizontal: 32,
    borderRadius: 8,
    width: '100%',
    alignItems: 'center',
  },
  updateBtnTxt: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
});
