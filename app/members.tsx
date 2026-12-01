import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Consumes } from '../src/domain/types';
import {
  a11y,
  confirmRemove,
  consumesLabel,
  formatPromptPay,
  isValidPromptPay,
  Palette,
} from '../src/ui';
import { useTheme } from '../src/ui/theme';
import { useStore } from '../src/data/store';

const OPTIONS: Consumes[] = ['both', 'food', 'drink'];

const consumesTint = (o: Consumes, c: Palette): string => {
  if (o === 'food') return c.food;
  if (o === 'drink') return c.drink;
  return c.primary;
};

export default function Members() {
  const { state, addMember, updateMember, removeMember } = useStore();
  const { colors: c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const router = useRouter();
  const [name, setName] = useState('');
  const [consumes, setConsumes] = useState<Consumes>('both');
  const [promptPay, setPromptPay] = useState('');
  // popup ถามปลายทางหลังเพิ่มสมาชิก (ไปหน้าบิล / อยู่หน้านี้ต่อ)
  const [askDest, setAskDest] = useState(false);

  const ppValid = isValidPromptPay(promptPay);
  const ppHasValue = promptPay.trim().length > 0;
  const canAdd = name.trim().length > 0 && ppValid;

  const submit = () => {
    if (!canAdd) return;
    addMember(name, consumes, promptPay.trim() || null);
    setName('');
    setConsumes('both');
    setPromptPay('');
    setAskDest(true);
  };

  const goBills = () => {
    setAskDest(false);
    router.push('/bills' as never);
  };

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      {/* การ์ดฟอร์มเพิ่มสมาชิก */}
      <View style={s.form}>
        <View style={s.formHeader}>
          <View style={s.formHeaderLeft}>
            <View style={s.formIconBadge}>
              <Text style={s.formIconText}>👤</Text>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.formTitle}>เพิ่มสมาชิกใหม่</Text>
              <Text style={s.formSubtitle}>ระบุข้อมูลเพื่อนร่วมโต๊ะ</Text>
            </View>
          </View>
          <View style={s.countPill}>
            <Text style={s.countPillText}>{state.members.length} คน</Text>
          </View>
        </View>

        <View style={s.fieldBlock}>
          <View style={s.fieldLabelRow}>
            <Text style={s.fieldLabel}>ชื่อสมาชิก</Text>
            <Text style={s.fieldHint}>จำเป็น</Text>
          </View>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="ชื่อสมาชิก"
            placeholderTextColor={c.sub}
            style={s.input}
            onSubmitEditing={submit}
            returnKeyType="done"
            accessibilityLabel="ชื่อสมาชิก"
            accessibilityHint="พิมพ์ชื่อคนที่จะเพิ่ม แล้วกดปุ่มเพิ่มสมาชิก"
          />
        </View>

        <View style={s.fieldBlock}>
          <View style={s.fieldLabelRow}>
            <Text style={s.fieldLabel}>กินอะไร</Text>
            <Text style={s.autoBadge}>คำนวณแยกอัตโนมัติ</Text>
          </View>
          <View style={s.chips}>
            {OPTIONS.map((o) => (
              <Chip
                key={o}
                s={s}
                c={c}
                label={consumesLabel[o]}
                active={consumes === o}
                onPress={() => setConsumes(o)}
              />
            ))}
          </View>
        </View>

        <View style={s.fieldBlock}>
          <View style={s.fieldLabelRow}>
            <Text style={s.fieldLabel}>พร้อมเพย์ (ไม่บังคับ)</Text>
            {ppHasValue && ppValid && (
              <View style={s.validBadge}>
                <Text style={s.validBadgeText}>✓ ถูกต้อง</Text>
              </View>
            )}
          </View>
          <TextInput
            value={promptPay}
            onChangeText={setPromptPay}
            placeholder="เบอร์มือถือ หรือ เลขบัตร ปชช."
            placeholderTextColor={c.sub}
            keyboardType="number-pad"
            style={[s.input, !ppValid && s.inputError]}
            accessibilityLabel="พร้อมเพย์ เบอร์มือถือหรือเลขบัตรประชาชน"
          />
          {!ppValid && (
            <Text style={s.errorText}>ต้องเป็นเบอร์มือถือ 10 หลัก หรือ เลขบัตร 13 หลัก</Text>
          )}
        </View>

        <Pressable
          style={[s.addBtn, !canAdd && s.addBtnDisabled]}
          onPress={submit}
          disabled={!canAdd}
          {...a11y('button', { disabled: !canAdd })}
          accessibilityLabel="เพิ่มสมาชิก"
          accessibilityHint={canAdd ? undefined : 'พิมพ์ชื่อก่อนจึงจะเพิ่มได้'}
        >
          <Text style={s.addBtnText}>+ เพิ่มสมาชิก</Text>
        </Pressable>
      </View>

      {/* หัวข้อรายชื่อสมาชิก */}
      {state.members.length > 0 && (
        <View style={s.listHeader}>
          <Text style={s.listTitle}>รายชื่อสมาชิกทั้งหมด</Text>
          <View style={s.listCountBadge}>
            <Text style={s.listCountText}>{state.members.length} คน</Text>
          </View>
        </View>
      )}

      {state.members.length === 0 && (
        <View style={s.emptyBox}>
          <Text style={s.emptyIcon}>👥</Text>
          <Text style={s.emptyTitle}>ยังไม่มีสมาชิก</Text>
          <Text style={s.emptyDesc}>พิมพ์ชื่อด้านบนแล้วกด “เพิ่มสมาชิก” เพื่อเริ่มต้น</Text>
        </View>
      )}

      {state.members.map((m) => {
        const tint = consumesTint(m.consumes, c);
        const initial = m.name.trim().charAt(0).toUpperCase() || '?';
        return (
          <View key={m.id} style={s.row}>
            <View style={[s.avatar, { backgroundColor: `${tint}20`, borderColor: `${tint}55` }]}>
              <Text style={[s.avatarText, { color: tint }]}>{initial}</Text>
            </View>
            <View style={{ flex: 1 }}>
              <View style={s.memberTopRow}>
                <Text style={s.name}>{m.name}</Text>
                {!m.promptPay && (
                  <View style={s.warnPill}>
                    <Text style={s.warnPillText}>ยังไม่ใส่พร้อมเพย์</Text>
                  </View>
                )}
              </View>
              <View style={s.chips}>
                {OPTIONS.map((o) => (
                  <Chip
                    key={o}
                    s={s}
                    c={c}
                    label={consumesLabel[o]}
                    active={m.consumes === o}
                    small
                    onPress={() => updateMember(m.id, { consumes: o })}
                  />
                ))}
              </View>
              <PromptPayEdit
                s={s}
                c={c}
                name={m.name}
                value={m.promptPay ?? ''}
                onSave={(v) => updateMember(m.id, { promptPay: v || null })}
              />
            </View>
            <View style={s.actions}>
              {/* ปุ่ม "มาถึง"/"กลับ" ปิดไว้ชั่วคราว — ใช้กับโหมดหารตามเวลาที่ปิดอยู่ */}
              <TinyBtn
                s={s}
                c={c}
                label="ลบ"
                color={c.danger}
                onPress={() => confirmRemove(m.name, () => removeMember(m.id))}
              />
            </View>
          </View>
        );
      })}

      {/* แบนเนอร์แนะนำความปลอดภัยพร้อมเพย์ */}
      <View style={s.tipBanner}>
        <Text style={s.tipIcon}>🛡️</Text>
        <Text style={s.tipText}>
          ข้อมูลสมาชิกและเบอร์พร้อมเพย์จะถูกบันทึกไว้ในกลุ่มนี้เพื่อสรุปบิลและสร้าง QR Code โดยอัตโนมัติ
        </Text>
      </View>

      {/* popup หลังเพิ่มสมาชิก — ถามว่าจะไปหน้าบิลต่อ หรืออยู่หน้านี้เพื่อเพิ่มสมาชิกคนอื่น */}
      <Modal visible={askDest} transparent animationType="fade" onRequestClose={() => setAskDest(false)}>
        <View style={s.overlay}>
          <View style={s.modalCard} accessibilityViewIsModal>
            <Text style={s.modalTitle}>เพิ่มสมาชิกแล้ว ✅</Text>
            <Text style={s.modalDesc}>จะไปหน้าบิลต่อ หรืออยู่หน้านี้เพื่อเพิ่มสมาชิกคนอื่น?</Text>
            <Pressable
              style={s.modalPrimary}
              onPress={goBills}
              accessibilityRole="button"
              accessibilityLabel="ไปหน้าบิล"
            >
              <Text style={s.modalPrimaryText}>ไปหน้าบิล</Text>
            </Pressable>
            <Pressable
              style={s.modalSecondary}
              onPress={() => setAskDest(false)}
              accessibilityRole="button"
              accessibilityLabel="เพิ่มสมาชิกต่อ"
            >
              <Text style={s.modalSecondaryText}>เพิ่มสมาชิกต่อ</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </ScrollView>
  );
}

type Styles = ReturnType<typeof makeStyles>;

/** แก้พร้อมเพย์ของสมาชิกแบบ inline (บันทึกเมื่อกดปุ่ม "บันทึก") */
function PromptPayEdit({
  s,
  c,
  name,
  value,
  onSave,
}: Readonly<{ s: Styles; c: Palette; name: string; value: string; onSave: (v: string) => void }>) {
  const [text, setText] = useState(value);
  // ค่าจากภายนอกเปลี่ยน (เพื่อนในกลุ่มแก้ผ่าน realtime) และเราไม่ได้พิมพ์ค้างไว้ → sync ตาม
  useEffect(() => {
    setText((prev) => (prev.trim() === value.trim() ? prev : value));
  }, [value]);

  const valid = isValidPromptPay(text);
  const dirty = text.trim() !== value.trim(); // มีการแก้ไขที่ยังไม่บันทึกไหม
  const canSave = dirty && valid;
  const save = () => {
    if (canSave) onSave(text.trim());
  };

  return (
    <View style={{ marginTop: 8, gap: 4 }}>
      <Text style={s.ppLabel}>พร้อมเพย์: {value ? formatPromptPay(value) : '— ยังไม่ระบุ'}</Text>
      <View style={s.ppRow}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="เบอร์มือถือ / เลขบัตร ปชช."
          placeholderTextColor={c.sub}
          keyboardType="number-pad"
          style={[s.ppInput, { flex: 1 }, !valid && s.inputError]}
          accessibilityLabel={`แก้พร้อมเพย์ของ ${name}`}
        />
        {/* ปุ่มบันทึก: โผล่เมื่อมีการแก้ไข, กดได้เมื่อค่าถูกต้อง */}
        {dirty && (
          <Pressable
            onPress={save}
            disabled={!canSave}
            style={[s.ppSaveBtn, !canSave && s.addBtnDisabled]}
            {...a11y('button', { disabled: !canSave })}
            accessibilityLabel={`บันทึกพร้อมเพย์ของ ${name}`}
            accessibilityHint={canSave ? undefined : 'กรอกพร้อมเพย์ให้ถูกต้องก่อนจึงจะบันทึกได้'}
          >
            <Text style={s.ppSaveText}>บันทึก</Text>
          </Pressable>
        )}
      </View>
      {!valid && <Text style={s.errorText}>ต้องเป็นเบอร์มือถือ 10 หลัก หรือ เลขบัตร 13 หลัก</Text>}
    </View>
  );
}

function Chip({
  s,
  c,
  label,
  active,
  small,
  onPress,
}: Readonly<{
  s: Styles;
  c: Palette;
  label: string;
  active: boolean;
  small?: boolean;
  onPress: () => void;
}>) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.chip, active && s.chipActive, small && s.chipSmall]}
      {...a11y('button', { selected: active })}
      accessibilityLabel={label}
    >
      {active && <View style={[s.chipDot, { backgroundColor: c.onPrimary }]} />}
      <Text style={[s.chipText, active && s.chipTextActive, small && { fontSize: 12 }]}>{label}</Text>
    </Pressable>
  );
}

function TinyBtn({
  s,
  c,
  label,
  color,
  active,
  toggle,
  onPress,
}: Readonly<{
  s: Styles;
  c: Palette;
  label: string;
  color: string;
  active?: boolean;
  /** เป็นปุ่มสองสถานะไหม (มา/กลับ) — ถ้าใช่ประกาศเป็น checkbox ให้ screen reader รู้สถานะ */
  toggle?: boolean;
  onPress: () => void;
}>) {
  return (
    <Pressable
      onPress={onPress}
      style={[s.tiny, { borderColor: color }, active && { backgroundColor: color }]}
      {...(toggle ? a11y('checkbox', { checked: !!active }) : a11y('button'))}
      accessibilityLabel={label}
    >
      <Text style={[s.tinyText, { color: active ? c.onLight : color }]}>{label}</Text>
    </Pressable>
  );
}

const makeStyles = (c: Palette) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bg },
  content: { padding: 16, gap: 14, paddingBottom: 32 },
  form: {
    backgroundColor: c.card,
    borderRadius: 16,
    padding: 16,
    gap: 14,
    borderWidth: 1,
    borderColor: c.border,
  },
  formHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  formHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  formIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: `${c.primary}1A`,
    alignItems: 'center',
    justifyContent: 'center',
  },
  formIconText: { fontSize: 18 },
  formTitle: { color: c.text, fontSize: 17, fontWeight: '700' },
  formSubtitle: { color: c.sub, fontSize: 12, marginTop: 1 },
  countPill: {
    backgroundColor: `${c.primary}18`,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  countPillText: { color: c.primary, fontSize: 12, fontWeight: '700' },
  fieldBlock: { gap: 6 },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  fieldLabel: { color: c.text, fontSize: 13, fontWeight: '700' },
  fieldHint: { color: c.sub, fontSize: 12 },
  autoBadge: { color: c.primary, fontSize: 11, fontWeight: '700' },
  validBadge: {
    backgroundColor: `${c.good}20`,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  validBadgeText: { color: c.good, fontSize: 11, fontWeight: '700' },
  input: {
    backgroundColor: c.cardAlt,
    color: c.text,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    minHeight: 48,
    borderWidth: 1,
    borderColor: c.border,
  },
  inputError: { borderWidth: 1, borderColor: c.danger },
  errorText: { color: c.danger, fontSize: 12 },
  ppLabel: { color: c.sub, fontSize: 12 },
  ppRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  ppInput: {
    backgroundColor: c.cardAlt,
    color: c.text,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 14,
    minHeight: 40,
    borderWidth: 1,
    borderColor: c.border,
  },
  ppSaveBtn: {
    backgroundColor: c.primary,
    borderRadius: 10,
    paddingHorizontal: 14,
    minHeight: 40,
    justifyContent: 'center',
  },
  ppSaveText: { color: c.onPrimary, fontWeight: '700', fontSize: 14 },
  chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: c.cardAlt,
    borderWidth: 1,
    borderColor: c.border,
    minHeight: 40,
  },
  chipSmall: { paddingVertical: 5, paddingHorizontal: 10, minHeight: 32, borderRadius: 999 },
  chipActive: { backgroundColor: c.primary, borderColor: c.primary },
  chipDot: { width: 6, height: 6, borderRadius: 3 },
  chipText: { color: c.sub, fontSize: 14, fontWeight: '600' },
  chipTextActive: { color: c.onPrimary, fontWeight: '700' },
  addBtn: {
    backgroundColor: c.primary,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  addBtnDisabled: { opacity: 0.4 },
  addBtnText: { color: c.onPrimary, fontWeight: '800', fontSize: 16 },
  listHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    marginTop: 4,
  },
  listTitle: { color: c.text, fontSize: 16, fontWeight: '700' },
  listCountBadge: {
    backgroundColor: c.cardAlt,
    borderWidth: 1,
    borderColor: c.border,
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  listCountText: { color: c.text, fontSize: 12, fontWeight: '700' },
  emptyBox: {
    backgroundColor: c.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    alignItems: 'center',
    gap: 6,
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  emptyIcon: { fontSize: 44 },
  emptyTitle: { color: c.text, fontSize: 16, fontWeight: '700' },
  emptyDesc: { color: c.sub, fontSize: 13, textAlign: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: c.card,
    borderRadius: 16,
    padding: 14,
    gap: 12,
    borderWidth: 1,
    borderColor: c.border,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  avatarText: { fontSize: 17, fontWeight: '800' },
  memberTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  name: { color: c.text, fontSize: 17, fontWeight: '700' },
  warnPill: {
    backgroundColor: `${c.food}20`,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 999,
  },
  warnPillText: { color: c.food, fontSize: 11, fontWeight: '700' },
  actions: { gap: 6, justifyContent: 'center' },
  tiny: {
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 64,
    minHeight: 40,
    justifyContent: 'center',
  },
  tinyText: { fontSize: 12, fontWeight: '700', textAlign: 'center' },
  tipBanner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    backgroundColor: c.cardAlt,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: c.border,
    marginTop: 4,
  },
  tipIcon: { fontSize: 16, marginTop: 1 },
  tipText: { color: c.sub, fontSize: 12, lineHeight: 18, flex: 1 },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: c.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: c.border,
    padding: 20,
    gap: 12,
  },
  modalTitle: { color: c.text, fontSize: 18, fontWeight: '800' },
  modalDesc: { color: c.sub, fontSize: 14, marginBottom: 4 },
  modalPrimary: {
    backgroundColor: c.primary,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  modalPrimaryText: { color: c.onPrimary, fontWeight: '800', fontSize: 15 },
  modalSecondary: {
    borderWidth: 1,
    borderColor: c.border,
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  modalSecondaryText: { color: c.text, fontWeight: '700', fontSize: 15 },
});
