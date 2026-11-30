import { useId, useState, type ComponentRef, type Ref } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { MinTouchTarget, Radius, Spacing, Typography } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

import { AppText } from './text';

export type TextFieldProps = Omit<TextInputProps, 'style'> & {
  label: string;
  error?: string;
  hint?: string;
  /** Champ mot de passe avec bouton « Afficher / Masquer ». */
  password?: boolean;
  ref?: Ref<TextFieldHandle>;
};

export type TextFieldHandle = ComponentRef<typeof TextInput>;

/** Champ de saisie avec libellé visible, aide et message d'erreur reliés au champ. */
export function TextField({
  label,
  error,
  hint,
  password = false,
  onFocus,
  onBlur,
  autoCapitalize,
  autoCorrect,
  ref,
  ...rest
}: TextFieldProps) {
  const c = useTheme();
  const id = useId();
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const borderColor = error ? c.danger : focused ? c.focus : c.border;

  return (
    <View style={styles.wrap}>
      <AppText variant="label" nativeID={`${id}-label`}>
        {label}
      </AppText>
      <View style={[styles.box, { backgroundColor: c.surface, borderColor, borderWidth: focused || error ? 2 : 1 }]}>
        <TextInput
          {...rest}
          ref={ref}
          accessibilityLabel={label}
          accessibilityLabelledBy={`${id}-label`}
          accessibilityHint={error ?? hint}
          aria-invalid={!!error}
          placeholderTextColor={c.textSecondary}
          secureTextEntry={password && !visible}
          autoCapitalize={password ? 'none' : autoCapitalize}
          autoCorrect={password ? false : autoCorrect}
          maxFontSizeMultiplier={1.6}
          style={[Typography.body, styles.input, { color: c.text }]}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
        />
        {password && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={visible ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
            onPress={() => setVisible((v) => !v)}
            style={styles.toggle}
          >
            <AppText variant="caption" tone="accent" style={styles.toggleText}>
              {visible ? 'Masquer' : 'Afficher'}
            </AppText>
          </Pressable>
        )}
      </View>
      {error ? (
        <AppText variant="caption" tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : hint ? (
        <AppText variant="caption" tone="secondary">
          {hint}
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: Spacing.xs },
  box: { flexDirection: 'row', alignItems: 'center', borderRadius: Radius.sm, minHeight: MinTouchTarget + 4 },
  input: { flex: 1, minWidth: 0, paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, minHeight: MinTouchTarget },
  toggle: { minHeight: MinTouchTarget, minWidth: MinTouchTarget, justifyContent: 'center', paddingHorizontal: Spacing.md },
  toggleText: { fontWeight: '600' },
});
