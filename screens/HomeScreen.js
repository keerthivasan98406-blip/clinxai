import React, { useRef, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Animated,
  Easing,
  Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

const HomeScreen = ({ onNavigateToChat, onScanPress }) => {
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(50)).current;
  const cardAnimations = useRef(
    Array(6).fill(0).map(() => new Animated.Value(0))
  ).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 800,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 800,
        useNativeDriver: true,
      }),
    ]).start();

    // Stagger card animations
    cardAnimations.forEach((anim, index) => {
      setTimeout(() => {
        Animated.timing(anim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }).start();
      }, index * 100 + 300);
    });
  }, []);

  const features = [
    {
      id: 1,
      icon: '💬',
      title: 'AI Chat',
      description: 'Chat with AI about any medical concerns',
      color: '#6366F1',
      onPress: onNavigateToChat,
    },
    {
      id: 2,
      icon: '📷',
      title: 'Scan Medicine',
      description: 'Scan barcode or medicine packaging',
      color: '#8B5CF6',
      onPress: onScanPress,
    },
    {
      id: 3,
      icon: '🩺',
      title: 'Symptoms',
      description: 'Check your symptoms with AI assistant',
      color: '#EC4899',
      onPress: onNavigateToChat,
    },
    {
      id: 4,
      icon: '💊',
      title: 'Medicine Info',
      description: 'Get information about medications',
      color: '#10B981',
      onPress: onNavigateToChat,
    },
    {
      id: 5,
      icon: '🚑',
      title: 'First Aid',
      description: 'Quick first aid guides & emergency tips',
      color: '#F59E0B',
      onPress: onNavigateToChat,
    },
    {
      id: 6,
      icon: '📋',
      title: 'Health Tips',
      description: 'Daily health tips and wellness advice',
      color: '#3B82F6',
      onPress: onNavigateToChat,
    },
  ];

  const quickActions = [
    { id: 1, text: 'Headache relief', icon: '🤕' },
    { id: 2, text: 'Fever symptoms', icon: '🌡️' },
    { id: 3, text: 'Cold & flu', icon: '🤧' },
    { id: 4, text: 'Stomach pain', icon: '🤢' },
  ];

  return (
    <View style={styles.container}>
      {/* Header */}
      <Animated.View 
        style={[
          styles.headerContainer,
          {
            opacity: fadeAnim,
            transform: [{ translateY: slideAnim }]
          }
        ]}
      >
        <View style={styles.headerContent}>
          <View style={styles.logoSection}>
            <View style={styles.logoContainer}>
              <LinearGradient
                colors={['#6366F1', '#8B5CF6']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoGradient}
              >
                <Text style={styles.logoIcon}>🧬</Text>
              </LinearGradient>
            </View>
            <View style={styles.titleSection}>
              <Text style={styles.appName}>Clinx AI</Text>
              <Text style={styles.subtitle}>Your AI Medical Assistant</Text>
            </View>
          </View>
        </View>
      </Animated.View>

      <ScrollView 
        style={styles.scrollView}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Welcome Section */}
        <Animated.View 
          style={[
            styles.welcomeSection,
            { opacity: fadeAnim }
          ]}
        >
          <Text style={styles.welcomeTitle}>Welcome to Clinx AI</Text>
          <Text style={styles.welcomeSubtitle}>
            Your personal AI-powered medical assistant. Choose a feature below to get started.
          </Text>
        </Animated.View>

        {/* Quick Actions */}
        <Animated.View style={[styles.section, { opacity: fadeAnim }]}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <ScrollView 
            horizontal 
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickActionsContainer}
          >
            {quickActions.map((action) => (
              <TouchableOpacity
                key={action.id}
                style={styles.quickActionButton}
                onPress={onNavigateToChat}
                activeOpacity={0.7}
              >
                <Text style={styles.quickActionIcon}>{action.icon}</Text>
                <Text style={styles.quickActionText}>{action.text}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </Animated.View>

        {/* Features Grid */}
        <Animated.View style={[styles.section, { opacity: fadeAnim }]}>
          <Text style={styles.sectionTitle}>All Features</Text>
          <View style={styles.featuresGrid}>
            {features.map((feature, index) => (
              <Animated.View
                key={feature.id}
                style={[
                  styles.featureCardWrapper,
                  {
                    opacity: cardAnimations[index],
                    transform: [
                      {
                        translateY: cardAnimations[index].interpolate({
                          inputRange: [0, 1],
                          outputRange: [30, 0],
                        }),
                      },
                    ],
                  },
                ]}
              >
                <TouchableOpacity
                  style={styles.featureCard}
                  onPress={feature.onPress}
                  activeOpacity={0.8}
                >
                  <LinearGradient
                    colors={[feature.color, feature.color + 'CC']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 1 }}
                    style={styles.featureCardGradient}
                  >
                    <View style={styles.featureIconContainer}>
                      <Text style={styles.featureIcon}>{feature.icon}</Text>
                    </View>
                    <Text style={styles.featureTitle}>{feature.title}</Text>
                    <Text style={styles.featureDescription}>
                      {feature.description}
                    </Text>
                  </LinearGradient>
                </TouchableOpacity>
              </Animated.View>
            ))}
          </View>
        </Animated.View>

        {/* Info Section */}
        <Animated.View style={[styles.infoSection, { opacity: fadeAnim }]}>
          <View style={styles.infoCard}>
            <Text style={styles.infoTitle}>⚠️ Important Notice</Text>
            <Text style={styles.infoText}>
              Clinx AI provides general health information and should not replace 
              professional medical advice. Always consult with a healthcare provider 
              for diagnosis and treatment.
            </Text>
          </View>
        </Animated.View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0F1C',
  },
  headerContainer: {
    paddingTop: Platform.OS === 'ios' ? 50 : 30,
    paddingBottom: 20,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(10, 15, 28, 0.95)',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(30, 144, 255, 0.1)',
  },
  headerContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    maxWidth: 600,
    alignSelf: 'center',
    width: '100%',
  },
  logoSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logoContainer: {
    position: 'relative',
  },
  logoGradient: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoIcon: {
    fontSize: 22,
  },
  titleSection: {
    marginLeft: 12,
  },
  appName: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#fff',
    letterSpacing: 0.5,
  },
  subtitle: {
    fontSize: 12,
    color: 'rgba(0, 212, 255, 0.8)',
    marginTop: 2,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 30,
  },
  welcomeSection: {
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 16,
    maxWidth: 600,
    alignSelf: 'center',
    width: '100%',
  },
  welcomeTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 8,
  },
  welcomeSubtitle: {
    fontSize: 15,
    color: 'rgba(255, 255, 255, 0.7)',
    lineHeight: 22,
  },
  section: {
    marginTop: 20,
    maxWidth: 600,
    alignSelf: 'center',
    width: '100%',
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#fff',
    marginBottom: 16,
    paddingHorizontal: 20,
  },
  quickActionsContainer: {
    paddingHorizontal: 16,
    gap: 10,
  },
  quickActionButton: {
    backgroundColor: 'rgba(99, 102, 241, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(99, 102, 241, 0.3)',
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginHorizontal: 4,
  },
  quickActionIcon: {
    fontSize: 24,
    marginBottom: 4,
  },
  quickActionText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '500',
  },
  featuresGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    paddingHorizontal: 16,
    gap: 12,
    justifyContent: 'center',
  },
  featureCardWrapper: {
    width: '47%',
  },
  featureCard: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  featureCardGradient: {
    padding: 16,
    minHeight: 140,
    justifyContent: 'center',
  },
  featureIconContainer: {
    marginBottom: 10,
  },
  featureIcon: {
    fontSize: 32,
  },
  featureTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#fff',
    marginBottom: 4,
  },
  featureDescription: {
    fontSize: 11,
    color: 'rgba(255, 255, 255, 0.8)',
    lineHeight: 16,
  },
  infoSection: {
    paddingHorizontal: 20,
    paddingTop: 24,
    maxWidth: 600,
    alignSelf: 'center',
    width: '100%',
  },
  infoCard: {
    backgroundColor: 'rgba(245, 158, 11, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.3)',
    borderRadius: 12,
    padding: 16,
  },
  infoTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#F59E0B',
    marginBottom: 8,
  },
  infoText: {
    fontSize: 12,
    color: 'rgba(255, 255, 255, 0.7)',
    lineHeight: 18,
  },
});

export default HomeScreen;
