import React from 'react';
import { Tabs } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { Palette } from '@/constants/designTokens';

type GlyphKind = 'discover' | 'requests' | 'sessions' | 'messages' | 'profile';

/**
 * Pictogrammes géométriques minimalistes en pur React Native (zéro émoji).
 */
function TabGlyph({ kind, active }: { kind: GlyphKind; active: boolean }) {
  const color = active ? Palette.ink : Palette.inkMuted;

  if (kind === 'discover') {
    return (
      <View style={styles.glyphBox}>
        <View style={[styles.compassRing, { borderColor: color }]}>
          <View style={[styles.compassDot, { backgroundColor: active ? Palette.accent : color }]} />
        </View>
      </View>
    );
  }
  if (kind === 'requests') {
    return (
      <View style={styles.glyphBox}>
        <View style={[styles.inboxFrame, { borderColor: color }]}>
          <View style={[styles.inboxLine, { backgroundColor: color }]} />
          <View style={[styles.inboxLineShort, { backgroundColor: active ? Palette.accent : color }]} />
        </View>
      </View>
    );
  }
  if (kind === 'sessions') {
    return (
      <View style={styles.glyphBox}>
        <View style={[styles.calFrame, { borderColor: color }]}>
          <View style={[styles.calHeader, { backgroundColor: active ? Palette.accent : color }]} />
        </View>
      </View>
    );
  }
  if (kind === 'messages') {
    return (
      <View style={styles.glyphBox}>
        <View style={[styles.bubbleFrame, { borderColor: color }]} />
      </View>
    );
  }
  return (
    <View style={styles.glyphBox}>
      <View style={[styles.personHead, { borderColor: color }]} />
      <View style={[styles.personShoulders, { borderColor: color }]} />
    </View>
  );
}

function TabItem({
  kind,
  focused,
  title,
}: {
  kind: GlyphKind;
  focused: boolean;
  title: string;
}) {
  return (
    <View style={styles.tabItem}>
      <View style={[styles.activeBar, focused && styles.activeBarOn]} />
      <TabGlyph kind={kind} active={focused} />
      <Text style={[styles.label, focused && styles.labelFocused]} numberOfLines={1}>
        {title}
      </Text>
    </View>
  );
}

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarStyle: styles.tabBar,
        tabBarShowLabel: false,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Découvrir',
          tabBarIcon: ({ focused }) => (
            <TabItem kind="discover" focused={focused} title="Découvrir" />
          ),
        }}
      />
      <Tabs.Screen
        name="requests"
        options={{
          title: 'Demandes',
          tabBarIcon: ({ focused }) => (
            <TabItem kind="requests" focused={focused} title="Demandes" />
          ),
        }}
      />
      <Tabs.Screen
        name="sessions"
        options={{
          title: 'Séances',
          tabBarIcon: ({ focused }) => (
            <TabItem kind="sessions" focused={focused} title="Séances" />
          ),
        }}
      />
      <Tabs.Screen
        name="messages"
        options={{
          title: 'Messages',
          tabBarIcon: ({ focused }) => (
            <TabItem kind="messages" focused={focused} title="Messages" />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profil',
          tabBarIcon: ({ focused }) => (
            <TabItem kind="profile" focused={focused} title="Profil" />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: Palette.surface,
    borderTopColor: Palette.border,
    borderTopWidth: 1,
    height: 66,
    paddingBottom: 6,
    paddingTop: 0,
  },
  tabItem: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 64,
    paddingTop: 6,
  },
  activeBar: {
    width: 24,
    height: 2.5,
    borderRadius: 2,
    backgroundColor: 'transparent',
    marginBottom: 6,
  },
  activeBarOn: {
    backgroundColor: Palette.accent,
  },
  glyphBox: {
    width: 20,
    height: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compassRing: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 1.75,
    alignItems: 'center',
    justifyContent: 'center',
  },
  compassDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  inboxFrame: {
    width: 16,
    height: 15,
    borderRadius: 3,
    borderWidth: 1.75,
    justifyContent: 'center',
    paddingHorizontal: 2.5,
    gap: 2.5,
  },
  inboxLine: {
    height: 1.75,
    width: '100%',
    borderRadius: 1,
  },
  inboxLineShort: {
    height: 1.75,
    width: '65%',
    borderRadius: 1,
  },
  calFrame: {
    width: 16,
    height: 15,
    borderRadius: 3,
    borderWidth: 1.75,
    overflow: 'hidden',
  },
  calHeader: {
    height: 4.5,
    width: '100%',
  },
  bubbleFrame: {
    width: 16,
    height: 14,
    borderRadius: 5,
    borderBottomLeftRadius: 1.5,
    borderWidth: 1.75,
  },
  personHead: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    borderWidth: 1.75,
    marginBottom: 1.5,
  },
  personShoulders: {
    width: 14,
    height: 6,
    borderTopLeftRadius: 7,
    borderTopRightRadius: 7,
    borderWidth: 1.75,
    borderBottomWidth: 0,
  },
  label: {
    color: Palette.inkMuted,
    fontSize: 10,
    fontWeight: '600',
    marginTop: 4,
    letterSpacing: 0.1,
  },
  labelFocused: {
    color: Palette.ink,
    fontWeight: '700',
  },
});
