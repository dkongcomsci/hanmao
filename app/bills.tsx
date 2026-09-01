import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { billIssues, computeBill } from '../src/domain/split';
import { baht, categoryLabel, Palette, splitModeLabel } from '../src/ui';
import { BillWizard } from '../src/ui/BillWizard';
import { useTheme } from '../src/ui/theme';
import { useStore } from '../src/data/store';

export default function Bills() {
  const { state } = useStore();
  const { colors: c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const router = useRouter();
  // เปิด popup เพิ่มบิลแบบ wizard (แทนฟอร์ม inline เดิม)
  const [wizardOpen, setWizardOpen] = useState(false);
  // เวลาอ้างอิงเดียวสำหรับทั้ง render (บิลโหมด "หารตามเวลา" ต้องใช้ค่าเดียวกันทุกจุด)
  const now = Date.now();

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      <Pressable
        style={s.addBtn}
        onPress={() => setWizardOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="เพิ่มบิลใหม่"
      >
        <Text style={s.addBtnText}>+ เพิ่มบิล</Text>
      </Pressable>

      {state.bills.length === 0 && (
        <View style={s.emptyBox}>
          <Text style={s.emptyIcon}>🧾</Text>
          <Text style={s.emptyTitle}>ยังไม่มีบิล</Text>
          <Text style={s.emptyDesc}>
            {state.members.length === 0
              ? 'เพิ่มสมาชิกที่แท็บ “สมาชิก” ก่อน แล้วค่อยสร้างบิล'
              : 'กดปุ่ม “+ เพิ่มบิล” ด้านบนเพื่อเริ่ม'}
          </Text>
        </View>
      )}

      {state.bills.map((b) => {
        const bd = computeBill(b, state.members, now);
        const payer = state.members.find((m) => m.id === b.paidById);
        // เหตุผลที่บิลยังไม่เข้าสรุป (ว่าง = ครบแล้ว) — บอกให้เห็นตั้งแต่หน้ารายการ
        const issues = billIssues(b, state.members);
        return (
          <Pressable
            key={b.id}
            style={[s.card, issues.length > 0 && s.cardIncomplete]}
            onPress={() => router.push(`/bill/${b.id}` as never)}
            accessibilityRole="button"
            accessibilityLabel={`บิล ${b.name} ยอดรวม ${baht(bd.total)}${
              issues.length > 0 ? ` ยังไม่เข้าสรุป: ${issues.join(', ')}` : ''
            } แตะเพื่อดูรายละเอียด`}
          >
            <View style={s.cardTop}>
              <Text style={s.cardName}>
                {b.name}
                {b.isTreat ? ' 🎁' : ''}
              </Text>
              <Text style={s.cardTotal}>{baht(bd.total)}</Text>
            </View>
            <Text style={s.cardMeta}>
              {categoryLabel[b.category]} · {splitModeLabel[b.splitMode]} · {b.items.length} เมนู
            </Text>
            <Text style={s.cardMeta}>คนจ่าย: {payer ? payer.name : '— ยังไม่ระบุ'}</Text>
            {issues.length > 0 && (
              <Text style={s.incompleteTag}>
                ⚠️ ยังไม่เข้าสรุป — {issues.join(' · ')}
              </Text>
            )}
          </Pressable>
        );
      })}

      <BillWizard visible={wizardOpen} onClose={() => setWizardOpen(false)} />
    </ScrollView>
  );
}

const makeStyles = (c: Palette) => StyleSheet.create({
  container: { flex: 1, backgroundColor: c.bg },
  content: { padding: 16, gap: 12 },
  addBtn: {
    backgroundColor: c.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  addBtnText: { color: c.onPrimary, fontWeight: '700', fontSize: 16 },
  emptyBox: { alignItems: 'center', gap: 6, paddingVertical: 32, paddingHorizontal: 24 },
  emptyIcon: { fontSize: 44 },
  emptyTitle: { color: c.text, fontSize: 16, fontWeight: '700' },
  emptyDesc: { color: c.sub, fontSize: 13, textAlign: 'center' },
  card: {
    backgroundColor: c.card,
    borderRadius: 14,
    padding: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: c.border,
  },
  cardIncomplete: { borderColor: c.food },
  cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  cardName: { color: c.text, fontSize: 18, fontWeight: '700' },
  cardTotal: { color: c.primary, fontSize: 18, fontWeight: '800' },
  cardMeta: { color: c.sub, fontSize: 13 },
  incompleteTag: { color: c.food, fontSize: 12, fontWeight: '700', marginTop: 4 },
});
