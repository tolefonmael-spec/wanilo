import React from 'react';
import Svg, { Circle, Path, G } from 'react-native-svg';
import { View, Text, StyleSheet } from 'react-native';
import { Colors, Typography } from '@/theme';

interface WaniloLogoProps {
  size?: number;
  variant?: 'icon' | 'full' | 'white';
}

/**
 * Logo officiel Wanilo — W dans un cercle bleu + "wanilo." texte
 * Fidèle à la charte graphique : cercle bleu #2B2FDE, W blanc avec dashes route
 */
export const WaniloLogo: React.FC<WaniloLogoProps> = ({
  size = 48,
  variant = 'full' }) => {
  const textColor = variant === 'white' ? '#FFFFFF' : '#1A2340';
  const fontSize = size * 0.58;

  return (
    <View style={styles.container}>
      {/* Icône circulaire */}
      <Svg width={size} height={size} viewBox="0 0 100 100">
        {/* Cercle fond bleu */}
        <Circle cx="50" cy="50" r="50" fill="#2B2FDE" />
        {/* Lettre W avec dashes route — stylisé comme le logo officiel */}
        <G fill="none" stroke="#FFFFFF" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round">
          {/* W principal */}
          <Path d="M18 28 L32 68 L50 42 L68 68 L82 28" />
          {/* Dashes route (petits traits symbolisant la route) */}
          <Path d="M26 22 L30 26" strokeWidth="3" />
          <Path d="M70 22 L74 26" strokeWidth="3" />
        </G>
      </Svg>

      {/* Texte "wanilo." — affiché seulement en mode full */}
      {variant !== 'icon' && (
        <Text
          style={[
            styles.wordmark,
            { fontSize, color: textColor },
          ]}
        >
          wanilo.
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center' },
  wordmark: {
    fontWeight: '700',
    letterSpacing: -0.5 } });
