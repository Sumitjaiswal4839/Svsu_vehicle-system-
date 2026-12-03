import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Image } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { theme } from '@/lib/theme';

export default function LogoScreen() {
  const router = useRouter();

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.logoContainer}>
          <Image 
            source={require('../../assets/logo.png')} 
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
      </View>
      <TouchableOpacity 
        style={styles.nextButton}
        onPress={() => router.push('/(onboarding)/terms')}
      >
        <Text style={styles.nextText}>NEXT</Text>
      </TouchableOpacity>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: theme.background,
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoContainer: {
    padding: 20,
    backgroundColor: '#fff', // From the sketch, the logo has a white background
    borderRadius: 8,
  },
  logo: {
    width: 200,
    height: 200,
  },
  nextButton: {
    position: 'absolute',
    bottom: 40,
    right: 30,
    padding: 15,
  },
  nextText: {
    color: theme.text,
    fontSize: 18,
    fontWeight: 'bold',
    letterSpacing: 1,
  },
});
