import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { ChatMessage } from '@/types';
import { formatChatTime } from '@/utils/helpers';
import { Palette, Radius } from '@/constants/designTokens';

interface ChatMessageBubbleProps {
  message: ChatMessage;
  isMe: boolean;
}

export const ChatMessageBubble: React.FC<ChatMessageBubbleProps> = ({
  message,
  isMe,
}) => {
  return (
    <View style={[styles.wrapper, isMe ? styles.wrapperMe : styles.wrapperOther]}>
      <View style={[styles.bubble, isMe ? styles.bubbleMe : styles.bubbleOther]}>
        <Text style={[styles.text, isMe ? styles.textMe : styles.textOther]}>
          {message.text}
        </Text>
        <Text style={[styles.time, isMe ? styles.timeMe : styles.timeOther]}>
          {formatChatTime(message.createdAt)}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    marginVertical: 4,
    flexDirection: 'row',
  },
  wrapperMe: {
    justifyContent: 'flex-end',
  },
  wrapperOther: {
    justifyContent: 'flex-start',
  },
  bubble: {
    maxWidth: '80%',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: Radius.lg,
  },
  bubbleMe: {
    backgroundColor: Palette.ink,
    borderBottomRightRadius: Radius.xs,
  },
  bubbleOther: {
    backgroundColor: Palette.surface,
    borderBottomLeftRadius: Radius.xs,
    borderWidth: 1,
    borderColor: Palette.border,
  },
  text: {
    fontSize: 14,
    lineHeight: 20,
  },
  textMe: {
    color: Palette.white,
  },
  textOther: {
    color: Palette.ink,
  },
  time: {
    fontSize: 10,
    marginTop: 5,
    alignSelf: 'flex-end',
    fontWeight: '600',
  },
  timeMe: {
    color: 'rgba(255, 255, 255, 0.65)',
  },
  timeOther: {
    color: Palette.inkMuted,
  },
});
