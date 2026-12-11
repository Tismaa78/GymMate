import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Palette, Radius } from '@/constants/designTokens';

interface SegmentedControlProps {
  options: string[];
  selectedIndex: number;
  onChange: (index: number) => void;
}

export const SegmentedControl: React.FC<SegmentedControlProps> = ({
  options,
  selectedIndex,
  onChange,
}) => {
  return (
    <View style={styles.container}>
      {options.map((opt, idx) => {
        const isSelected = idx === selectedIndex;
        return (
          <TouchableOpacity
            key={idx}
            style={[styles.tab, isSelected && styles.tabSelected]}
            onPress={() => onChange(idx)}
            activeOpacity={0.8}
          >
            <Text style={[styles.text, isSelected && styles.textSelected]}>
              {opt}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: Palette.surfaceMuted,
    borderRadius: Radius.md,
    padding: 3,
    marginVertical: 10,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  tab: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: Radius.sm + 1,
    alignItems: 'center',
  },
  tabSelected: {
    backgroundColor: Palette.surface,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  text: {
    color: Palette.inkMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  textSelected: {
    color: Palette.ink,
    fontWeight: '700',
  },
});
