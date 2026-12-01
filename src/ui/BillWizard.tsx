import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useStore } from '../data/store';
import { uuid } from '../utils/id';
import { a11y, baht, friendlyError, notify, Palette } from './index';
import { useTheme } from './theme';

// <BillWizard/> — popup สร้างบิลแบบง่าย 2 ขั้น (แทนฟอร์ม inline เดิมบนหน้า /bills)
//   ขั้น 1: ชื่อบิล + ใครออกเงิน
//   ขั้น 2: เมนู + ราคา (เพิ่มได้หลายรายการ)
// กด "สร้างบิล" → เขียนลง store (addBill + updateBill + addItem) → ถามปลายทาง (เหมือน savedModal)
// หมวดบิล default = 'mixed' (รวม/ทุกคน) แก้ทีหลังได้ในหน้ารายละเอียดบิล
//
// วางไว้ใน src/ui/ (ไม่ใช่ app/) เพราะไฟล์ใน app/ จะกลายเป็น route ของ expo-router

/** รายการเมนูที่กรอกค้างไว้ใน wizard (ยังไม่ commit ลง store) */
type DraftItem = { id: string; name: string; price: number };

export function BillWizard({ visible, onClose }: Readonly<{ visible: boolean; onClose: () => void }>) {
  const { state, addBill, updateBill, addItem } = useStore();
  const { colors: c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const router = useRouter();

  // step: 1 = ชื่อ+คนจ่าย, 2 = เมนู, 'done' = ถามปลายทางหลังสร้างเสร็จ
  const [step, setStep] = useState<1 | 2 | 'done'>(1);
  const [name, setName] = useState('');
  const [payerId, setPayerId] = useState<string | null>(null);
  const [items, setItems] = useState<DraftItem[]>([]);
  const [itemName, setItemName] = useState('');
  const [itemPrice, setItemPrice] = useState('');

  // ล้างค่าทุกครั้งที่ปิด — เปิดใหม่เริ่มจากขั้น 1 เสมอ
  const reset = () => {
    setStep(1);
    setName('');
    setPayerId(null);
    setItems([]);
    setItemName('');
    setItemPrice('');
  };
  const close = () => {
    reset();
    onClose();
  };

  const priceNum = parseFloat(itemPrice);
  const canAddItem = itemName.trim().length > 0 && !isNaN(priceNum);
  const addDraftItem = () => {
    if (!canAddItem) return;
    setItems((prev) => [...prev, { id: uuid(), name: itemName.trim(), price: priceNum }]);
    setItemName('');
    setItemPrice('');
  };
  const removeDraftItem = (id: string) => setItems((prev) => prev.filter((it) => it.id !== id));

  const canNext = !!payerId; // ต้องเลือกคนจ่ายก่อนไปขั้น 2
  const canCreate = items.length > 0;

  const create = () => {
    if (!canCreate || !payerId) return;
    const label = name.trim() || `บิล ${state.bills.length + 1}`;
    try {
      // addBill/updateBill/addItem commit เข้า stateRef แบบ sync — เรียกต่อกันใน handler เดียวได้
      const id = addBill(label, 'mixed');
      updateBill(id, { paidById: payerId });
      items.forEach((it) => addItem(id, it.name, it.price));
    } catch (e) {
      notify('สร้างบิลไม่สำเร็จ', friendlyError(e, 'ลองใหม่อีกครั้ง'));
      return;
    }
    setStep('done');
  };

  const goSummary = () => {
    reset();
    onClose();
    router.push('/summary' as never);
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={s.overlay}>
        <View style={s.card} accessibilityViewIsModal>
          {step !== 'done' && (
            <>
              <View style={s.header}>
                <Text style={s.title}>เพิ่มบิลใหม่</Text>
                <Text style={s.stepBadge}>ขั้น {step}/2</Text>
              </View>

              {step === 1 && (
                <ScrollView style={s.body} contentContainerStyle={s.bodyContent}>
                  <Text style={s.label}>ชื่อบิล</Text>
                  <TextInput
                    value={name}
                    onChangeText={setName}
                    placeholder="เช่น ร้านหมูกระทะ / เบียร์รอบ 2"
                    placeholderTextColor={c.sub}
                    style={s.input}
                    accessibilityLabel="ชื่อบิล"
                    accessibilityHint="ปล่อยว่างได้ ระบบจะตั้งชื่อบิลให้อัตโนมัติ"
                  />

                  <Text style={s.label}>
                    ใครออกเงินบิลนี้ <Text style={s.required}>*</Text>
                  </Text>
                  {state.members.length === 0 ? (
                    <Pressable
                      style={s.linkBtn}
                      onPress={() => {
                        close();
                        router.push('/members' as never);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel="ไปหน้าเพิ่มสมาชิก"
                    >
                      <Text style={s.linkBtnText}>ยังไม่มีสมาชิก — แตะเพื่อไปเพิ่ม</Text>
                    </Pressable>
                  ) : (
                    <View style={s.chips}>
                      {state.members.map((m) => (
                        <Pressable
                          key={m.id}
                          onPress={() => setPayerId(m.id)}
                          style={[s.chip, payerId === m.id && s.chipActive]}
                          {...a11y('button', { selected: payerId === m.id })}
                          accessibilityLabel={`คนออกเงิน ${m.name}`}
                        >
                          <Text style={[s.chipText, payerId === m.id && s.chipTextActive]}>
                            {m.name}
                          </Text>
                        </Pressable>
                      ))}
                    </View>
                  )}
                </ScrollView>
              )}

              {step === 2 && (
                <ScrollView style={s.body} contentContainerStyle={s.bodyContent}>
                  <Text style={s.label}>เมนู & ราคา</Text>
                  <View style={s.addItemRow}>
                    <TextInput
                      value={itemName}
                      onChangeText={setItemName}
                      placeholder="ชื่อเมนู"
                      placeholderTextColor={c.sub}
                      style={[s.input, { flex: 1, minWidth: 0 }]}
                      accessibilityLabel="ชื่อเมนู"
                      onSubmitEditing={addDraftItem}
                    />
                    <TextInput
                      value={itemPrice}
                      onChangeText={setItemPrice}
                      placeholder="ราคา"
                      placeholderTextColor={c.sub}
                      keyboardType="numeric"
                      style={[s.input, { width: 84 }]}
                      accessibilityLabel="ราคาเมนู"
                      onSubmitEditing={addDraftItem}
                    />
                    <Pressable
                      style={[s.addSmall, !canAddItem && s.btnDisabled]}
                      onPress={addDraftItem}
                      disabled={!canAddItem}
                      {...a11y('button', { disabled: !canAddItem })}
                      accessibilityLabel="เพิ่มเมนู"
                      accessibilityHint={canAddItem ? undefined : 'ใส่ชื่อเมนูและราคาก่อนจึงจะเพิ่มได้'}
                    >
                      <Text style={s.addSmallText}>+</Text>
                    </Pressable>
                  </View>
                  {!canAddItem && (itemName.trim().length > 0 || itemPrice.length > 0) && (
                    <Text style={s.errorText}>ต้องใส่ทั้งชื่อเมนูและราคา (ตัวเลข) ก่อนจึงจะเพิ่มได้</Text>
                  )}
                  {items.length === 0 && (
                    <Text style={s.hint}>ยังไม่มีเมนู — ใส่ชื่อเมนูกับราคาด้านบนแล้วกด +</Text>
                  )}
                  {items.map((it) => (
                    <View key={it.id} style={s.itemRow}>
                      <Text style={s.itemName}>{it.name}</Text>
                      <Text style={s.itemPrice}>{baht(it.price)}</Text>
                      <Pressable
                        style={s.delBtn}
                        onPress={() => removeDraftItem(it.id)}
                        accessibilityRole="button"
                        accessibilityLabel={`ลบเมนู ${it.name}`}
                      >
                        <Text style={s.del}>✕</Text>
                      </Pressable>
                    </View>
                  ))}
                </ScrollView>
              )}

              {/* ปุ่มควบคุมขั้น */}
              <View style={s.footer}>
                {step === 1 ? (
                  <Pressable
                    style={s.footerCancel}
                    onPress={close}
                    accessibilityRole="button"
                    accessibilityLabel="ยกเลิก"
                  >
                    <Text style={s.footerCancelText}>ยกเลิก</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    style={s.footerCancel}
                    onPress={() => setStep(1)}
                    accessibilityRole="button"
                    accessibilityLabel="ย้อนกลับ"
                  >
                    <Text style={s.footerCancelText}>ย้อนกลับ</Text>
                  </Pressable>
                )}
                {step === 1 ? (
                  <Pressable
                    style={[s.footerPrimary, !canNext && s.btnDisabled]}
                    onPress={() => canNext && setStep(2)}
                    disabled={!canNext}
                    {...a11y('button', { disabled: !canNext })}
                    accessibilityLabel="ถัดไป"
                    accessibilityHint={canNext ? undefined : 'เลือกคนออกเงินก่อนจึงจะไปต่อได้'}
                  >
                    <Text style={s.footerPrimaryText}>ถัดไป</Text>
                  </Pressable>
                ) : (
                  <Pressable
                    style={[s.footerPrimary, !canCreate && s.btnDisabled]}
                    onPress={create}
                    disabled={!canCreate}
                    {...a11y('button', { disabled: !canCreate })}
                    accessibilityLabel="สร้างบิล"
                    accessibilityHint={canCreate ? undefined : 'เพิ่มเมนูอย่างน้อย 1 รายการก่อนจึงจะสร้างได้'}
                  >
                    <Text style={s.footerPrimaryText}>สร้างบิล</Text>
                  </Pressable>
                )}
              </View>
            </>
          )}

          {step === 'done' && (
            <>
              <Text style={s.title}>สร้างบิลแล้ว ✅</Text>
              <Text style={s.doneDesc}>จะไปหน้าไหนต่อดี?</Text>
              <Pressable
                style={s.footerPrimary}
                onPress={goSummary}
                accessibilityRole="button"
                accessibilityLabel="ไปหน้าสรุปหารเงิน"
              >
                <Text style={s.footerPrimaryText}>สรุปหารเงิน</Text>
              </Pressable>
              <Pressable
                style={s.footerSecondary}
                onPress={close}
                accessibilityRole="button"
                accessibilityLabel="ดูบิลทั้งหมด"
              >
                <Text style={s.footerSecondaryText}>บิลทั้งหมด</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    overlay: {
      flex: 1,
      backgroundColor: 'rgba(0,0,0,0.5)',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
    },
    card: {
      width: '100%',
      maxWidth: 400,
      maxHeight: '85%',
      backgroundColor: c.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      padding: 20,
      gap: 12,
    },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    title: { color: c.text, fontSize: 18, fontWeight: '800' },
    stepBadge: { color: c.sub, fontSize: 13, fontWeight: '700' },
    body: { maxHeight: 360 },
    bodyContent: { gap: 10 },
    label: { color: c.text, fontSize: 15, fontWeight: '700', marginTop: 4 },
    required: { color: c.danger, fontWeight: '800' },
    hint: { color: c.sub, fontSize: 12 },
    errorText: { color: c.danger, fontSize: 12 },
    btnDisabled: { opacity: 0.4 },
    input: {
      backgroundColor: c.cardAlt,
      color: c.text,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 10,
      fontSize: 16,
    },
    linkBtn: { paddingVertical: 10, paddingHorizontal: 4, minHeight: 40, justifyContent: 'center' },
    linkBtnText: { color: c.primary, fontSize: 14, fontWeight: '700' },
    chips: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
    chip: {
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 20,
      backgroundColor: c.cardAlt,
      borderWidth: 1,
      borderColor: c.border,
      minHeight: 40,
      justifyContent: 'center',
    },
    chipActive: { backgroundColor: c.primary, borderColor: c.primary },
    chipText: { color: c.sub, fontSize: 14 },
    chipTextActive: { color: c.onPrimary, fontWeight: '700' },
    addItemRow: { flexDirection: 'row', gap: 8, alignItems: 'center', flexWrap: 'wrap' },
    addSmall: {
      backgroundColor: c.primary,
      borderRadius: 10,
      width: 48,
      height: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    addSmallText: { color: c.onPrimary, fontWeight: '800', fontSize: 22 },
    itemRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: c.cardAlt,
      borderRadius: 10,
      paddingVertical: 10,
      paddingHorizontal: 12,
    },
    itemName: { color: c.text, fontSize: 15, fontWeight: '600', flex: 1 },
    itemPrice: { color: c.text, fontSize: 15 },
    delBtn: { minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' },
    del: { color: c.danger, fontSize: 18 },
    footer: { flexDirection: 'row', gap: 10, marginTop: 4 },
    footerCancel: {
      flex: 1,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 48,
    },
    footerCancelText: { color: c.text, fontWeight: '700', fontSize: 15 },
    footerPrimary: {
      flex: 1,
      backgroundColor: c.primary,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 48,
    },
    footerPrimaryText: { color: c.onPrimary, fontWeight: '800', fontSize: 15 },
    footerSecondary: {
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 48,
    },
    footerSecondaryText: { color: c.text, fontWeight: '700', fontSize: 15 },
    doneDesc: { color: c.sub, fontSize: 14, marginBottom: 4 },
  });
