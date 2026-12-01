import { useRouter } from 'expo-router';
import { ReactNode, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import {
  billComplete,
  billIssues,
  computeBill,
  computeTotals,
  settleUp,
} from '../src/domain/split';
import { Consumes } from '../src/domain/types';
import { useStore } from '../src/data/store';
import {
  a11y,
  baht,
  categoryLabel,
  confirmAction,
  confirmRemove,
  consumesLabel,
  friendlyError,
  isValidPromptPay,
  notify,
  Palette,
  splitModeLabel,
} from '../src/ui';
import { useTheme } from '../src/ui/theme';

const CONSUMES_OPTIONS: Consumes[] = ['both', 'food', 'drink'];

export default function Home() {
  const {
    state,
    mode,
    group,
    remoteEnabled,
    reset,
    addMember,
    removeMember,
    addBill,
    updateBill,
    addItem,
  } = useStore();
  const { colors: c } = useTheme();
  const s = useMemo(() => makeStyles(c), [c]);
  const router = useRouter();

  // เวลาอ้างอิงเดียวต่อ render — ส่งเข้าฟังก์ชันโดเมนทุกตัวในหน้านี้ให้ยอดและรายการโอนตรงกัน
  const now = Date.now();

  // ---- state ฟอร์มเพิ่มคน (ขั้น 1) ----
  const [memberName, setMemberName] = useState('');
  const [consumes, setConsumes] = useState<Consumes>('both');
  const [showPromptPay, setShowPromptPay] = useState(false);
  const [promptPay, setPromptPay] = useState('');

  // ---- state ฟอร์มเพิ่มบิลเร็ว (ขั้น 2) ----
  const [billName, setBillName] = useState('');
  const [billAmount, setBillAmount] = useState('');
  const [payerId, setPayerId] = useState<string | null>(null);

  const hasData = state.members.length > 0 || state.bills.length > 0;
  const inGroup = remoteEnabled && mode === 'group' && !!group;

  // เลือกคนจ่ายตั้งต้นให้อัตโนมัติถ้ายังไม่ได้เลือกหรือคนที่เลือกไว้ถูกลบไปแล้ว
  const effectivePayerId = state.members.some((m) => m.id === payerId)
    ? payerId
    : state.members[0]?.id ?? null;

  // เช็กว่าแต่ละขั้นปลดล็อกหรือยัง
  const hasMembers = state.members.length > 0;
  const hasCompleteBill = state.bills.some((b) => billComplete(b, state.members));

  // คำนวณสรุปสดเมื่อมีบิลสมบูรณ์อย่างน้อย 1 บิล
  const totals = hasCompleteBill ? computeTotals(state, now) : null;
  const transfers = hasCompleteBill ? settleUp(state, now) : [];

  // ---- action: รีเซ็ตข้อมูล ----
  const startFresh = () => {
    if (!hasData) return;
    confirmAction({
      title: 'เริ่มทำรายการใหม่',
      message:
        'ลบสมาชิกและบิลทั้งหมด แล้วเริ่มใหม่เหมือนเพิ่งเข้าใช้ครั้งแรก (ลบถาวร กู้คืนไม่ได้)',
      confirmLabel: 'ลบทั้งหมดแล้วเริ่มใหม่',
      onConfirm: () => {
        try {
          reset();
          notify('เริ่มรายการใหม่แล้ว');
        } catch (e) {
          notify('ทำรายการไม่สำเร็จ', friendlyError(e, 'ลองใหม่อีกครั้ง'));
        }
      },
    });
  };

  // ---- action: เพิ่มคนแบบ inline (ไม่มี popup) ----
  const ppValid = isValidPromptPay(promptPay);
  const canAddMember = memberName.trim().length > 0 && ppValid;

  const submitMember = () => {
    if (!canAddMember) return;
    try {
      addMember(memberName.trim(), consumes, promptPay.trim() || null);
      setMemberName('');
      setConsumes('both');
      setPromptPay('');
    } catch (e) {
      notify('เพิ่มสมาชิกไม่สำเร็จ', friendlyError(e, 'ลองใหม่อีกครั้ง'));
    }
  };

  // ---- action: เพิ่มบิลเร็วใน 1 แตะ (equal / mixed) ----
  const amountNum = parseFloat(billAmount);
  const canAddBill = !isNaN(amountNum) && amountNum > 0 && !!effectivePayerId;

  const submitQuickBill = () => {
    if (!canAddBill || !effectivePayerId) return;
    const label = billName.trim() || `บิล ${state.bills.length + 1}`;
    try {
      const id = addBill(label, 'mixed');
      updateBill(id, { paidById: effectivePayerId });
      addItem(id, label, amountNum);
      setBillName('');
      setBillAmount('');
    } catch (e) {
      notify('เพิ่มบิลไม่สำเร็จ', friendlyError(e, 'ลองใหม่อีกครั้ง'));
    }
  };

  // ---- action: สร้างบิลแล้วไปหน้าตั้งค่าละเอียด ----
  const openDetailedBill = () => {
    const label = billName.trim() || `บิล ${state.bills.length + 1}`;
    try {
      const id = addBill(label, 'mixed');
      if (effectivePayerId) {
        updateBill(id, { paidById: effectivePayerId });
      }
      if (!isNaN(amountNum) && amountNum > 0) {
        addItem(id, label, amountNum);
      }
      setBillName('');
      setBillAmount('');
      router.push(`/bill/${id}` as never);
    } catch (e) {
      notify('สร้างบิลไม่สำเร็จ', friendlyError(e, 'ลองใหม่อีกครั้ง'));
    }
  };

  return (
    <ScrollView style={s.container} contentContainerStyle={s.content}>
      {/* แถบด้านบน: กลุ่ม/QR + เริ่มใหม่ */}
      <View style={s.topBar}>
        <Pressable
          style={[s.pillBtn, inGroup && s.pillBtnActive]}
          onPress={() => router.push('/group' as never)}
          accessibilityRole="button"
          accessibilityLabel={
            inGroup
              ? `กลุ่ม ${group.name} แตะเพื่อดู QR`
              : 'กลุ่ม / QR'
          }
        >
          {inGroup ? (
            <View style={s.greenDot} />
          ) : (
            <Text style={s.pillIcon}>👥</Text>
          )}
          <Text style={s.pillText} numberOfLines={1}>
            {inGroup ? group.name : 'กลุ่ม / QR'}
          </Text>
        </Pressable>

        <Pressable
          style={[s.resetBtn, !hasData && s.btnDisabled]}
          onPress={startFresh}
          disabled={!hasData}
          {...a11y('button', { disabled: !hasData })}
          accessibilityLabel="เริ่มใหม่"
        >
          <Text style={s.resetBtnText}>เริ่มใหม่</Text>
        </Pressable>
      </View>

      {/* ==================== ขั้นตอน 1-3 (Vertical Left-Rail Stepper) ==================== */}
      <View style={s.stepperList}>
        {/* ขั้น 1: เพิ่มคน (ปลดล็อกเสมอ) */}
        <StepperRow
          s={s}
          stepNumber={1}
          status={hasMembers ? 'done' : 'active'}
          isFirst
        >
          <View style={s.card}>
            <View style={s.sectionHeader}>
              <View style={{ flex: 1 }}>
                <Text style={s.sectionTitle}>1. เพิ่มคน</Text>
                <Text style={s.sectionSub}>
                  {hasMembers
                    ? `มีสมาชิกแล้ว ${state.members.length} คน`
                    : 'เพิ่มชื่อเพื่อนที่ร่วมหารได้เลย'}
                </Text>
              </View>
              {hasMembers && (
                <Pressable
                  style={s.linkPill}
                  onPress={() => router.push('/members' as never)}
                  accessibilityRole="button"
                  accessibilityLabel="แก้ไขสมาชิกทั้งหมด"
                >
                  <Text style={s.linkPillText}>จัดการ ›</Text>
                </Pressable>
              )}
            </View>

            <TextInput
              value={memberName}
              onChangeText={setMemberName}
              placeholder="ชื่อเพื่อน (เช่น บอล, มินท์)"
              placeholderTextColor={c.sub}
              style={s.input}
              onSubmitEditing={submitMember}
              returnKeyType="done"
              accessibilityLabel="ชื่อสมาชิก"
            />

            {/* เลือกหมวดที่กิน */}
            <View style={s.chipRow}>
              {CONSUMES_OPTIONS.map((o) => {
                const active = consumes === o;
                return (
                  <Pressable
                    key={o}
                    style={[s.chip, active && s.chipActive]}
                    onPress={() => setConsumes(o)}
                    {...a11y('button', { selected: active })}
                    accessibilityLabel={`กิน ${consumesLabel[o]}`}
                  >
                    <Text style={[s.chipText, active && s.chipTextActive]}>
                      {consumesLabel[o]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {/* ช่องพร้อมเพย์แบบพับเก็บได้ (ไม่บังคับ) */}
            <Pressable
              style={s.collapseToggle}
              onPress={() => setShowPromptPay((v) => !v)}
              {...a11y('button', { expanded: showPromptPay })}
              accessibilityLabel="พร้อมเพย์ ไม่บังคับ"
            >
              <Text style={s.collapseToggleText}>
                {showPromptPay
                  ? 'ซ่อนช่องพร้อมเพย์ ▲'
                  : '+ ใส่พร้อมเพย์ (ไม่บังคับ) ▼'}
              </Text>
            </Pressable>

            {showPromptPay && (
              <View style={s.ppWrap}>
                <TextInput
                  value={promptPay}
                  onChangeText={setPromptPay}
                  placeholder="เบอร์มือถือ 10 หลัก หรือ เลขบัตร 13 หลัก"
                  placeholderTextColor={c.sub}
                  keyboardType="number-pad"
                  style={[s.input, !ppValid && s.inputError]}
                  accessibilityLabel="พร้อมเพย์"
                />
                {!ppValid && (
                  <Text style={s.errorText}>
                    ต้องเป็นเบอร์มือถือ 10 หลัก หรือ เลขบัตร 13 หลัก
                  </Text>
                )}
              </View>
            )}

            <Pressable
              style={[s.primaryBtn, !canAddMember && s.btnDisabled]}
              onPress={submitMember}
              disabled={!canAddMember}
              {...a11y('button', { disabled: !canAddMember })}
              accessibilityLabel="เพิ่มสมาชิก"
            >
              <Text style={s.primaryBtnText}>+ เพิ่ม</Text>
            </Pressable>

            {/* รายชื่อสมาชิกที่เพิ่มแล้ว */}
            {hasMembers && (
              <View style={s.memberList}>
                {state.members.map((m) => (
                  <View key={m.id} style={s.memberChip}>
                    <Pressable
                      style={s.memberChipMain}
                      onPress={() => router.push('/members' as never)}
                      accessibilityRole="button"
                      accessibilityLabel={`สมาชิก ${m.name} ${consumesLabel[m.consumes]} แตะเพื่อแก้ไข`}
                    >
                      <Text style={s.memberChipName}>{m.name}</Text>
                      <Text style={s.memberChipMeta}>
                        {consumesLabel[m.consumes]}
                      </Text>
                    </Pressable>
                    <Pressable
                      style={s.memberRemoveBtn}
                      onPress={() => confirmRemove(m.name, () => removeMember(m.id))}
                      accessibilityRole="button"
                      accessibilityLabel={`ลบ ${m.name}`}
                      hitSlop={6}
                    >
                      <Text style={s.memberRemoveText}>✕</Text>
                    </Pressable>
                  </View>
                ))}
              </View>
            )}
          </View>
        </StepperRow>

        {/* ขั้น 2: ใส่บิล */}
        <StepperRow
          s={s}
          stepNumber={2}
          status={
            hasCompleteBill ? 'done' : hasMembers ? 'active' : 'locked'
          }
          prevDone={hasMembers}
        >
          {!hasMembers ? (
            <LockedCard
              s={s}
              title="2. ใส่บิล"
              desc="เพิ่มสมาชิกอย่างน้อย 1 คนด้านบนก่อน เพื่อปลดล็อกการใส่บิล"
            />
          ) : (
            <View style={s.card}>
              <View style={s.sectionHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={s.sectionTitle}>2. ใส่บิล</Text>
                  <Text style={s.sectionSub}>
                    กรอกยอดแล้วเลือกคนจ่าย เพิ่มได้ทันทีใน 1 แตะ
                  </Text>
                </View>
                {state.bills.length > 0 && (
                  <Pressable
                    style={s.linkPill}
                    onPress={() => router.push('/bills' as never)}
                    accessibilityRole="button"
                    accessibilityLabel="ดูบิลทั้งหมด"
                  >
                    <Text style={s.linkPillText}>ดูทั้งหมด ›</Text>
                  </Pressable>
                )}
              </View>

              <TextInput
                value={billName}
                onChangeText={setBillName}
                placeholder={`ชื่อบิล (เว้นว่าง = บิล ${state.bills.length + 1})`}
                placeholderTextColor={c.sub}
                style={s.input}
                accessibilityLabel="ชื่อบิลด่วน"
              />

              <TextInput
                value={billAmount}
                onChangeText={setBillAmount}
                placeholder="ยอดรวม (บาท) เช่น 1200"
                placeholderTextColor={c.sub}
                keyboardType="decimal-pad"
                style={s.input}
                accessibilityLabel="ยอดรวมบิล"
              />

              <Text style={s.fieldLabel}>ใครออกเงินบิลนี้?</Text>
              <View style={s.chipRow}>
                {state.members.map((m) => {
                  const active = effectivePayerId === m.id;
                  return (
                    <Pressable
                      key={m.id}
                      style={[s.chip, active && s.chipActive]}
                      onPress={() => setPayerId(m.id)}
                      {...a11y('button', { selected: active })}
                      accessibilityLabel={`คนจ่าย ${m.name}`}
                    >
                      <Text style={[s.chipText, active && s.chipTextActive]}>
                        {m.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>

              <Pressable
                style={[s.primaryBtn, !canAddBill && s.btnDisabled]}
                onPress={submitQuickBill}
                disabled={!canAddBill}
                {...a11y('button', { disabled: !canAddBill })}
                accessibilityLabel="เพิ่มบิลนี้"
              >
                <Text style={s.primaryBtnText}>+ เพิ่มบิลนี้</Text>
              </Pressable>

              <Pressable
                style={s.secondaryBtn}
                onPress={openDetailedBill}
                accessibilityRole="button"
                accessibilityLabel="ตั้งค่าละเอียด แยกเมนู VAT Service Charge"
              >
                <Text style={s.secondaryBtnText}>
                  ตั้งค่าละเอียด (แยกเมนู / VAT / SC)
                </Text>
              </Pressable>

              {/* รายการบิลที่เพิ่มแล้ว (แบบกระชับ) */}
              {state.bills.length > 0 && (
                <View style={s.billList}>
                  {state.bills.map((b) => {
                    const bd = computeBill(b, state.members, now);
                    const payer = state.members.find((m) => m.id === b.paidById);
                    const issues = billIssues(b, state.members);
                    return (
                      <Pressable
                        key={b.id}
                        style={[s.billRow, issues.length > 0 && s.billRowIncomplete]}
                        onPress={() => router.push(`/bill/${b.id}` as never)}
                        accessibilityRole="button"
                        accessibilityLabel={`บิล ${b.name} ยอด ${baht(bd.total)} แตะเพื่อแก้ไข`}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={s.billRowTitle}>
                            {b.name}
                            {b.isTreat ? ' 🎁' : ''}
                          </Text>
                          <Text style={s.billRowMeta}>
                            {categoryLabel[b.category]} · {splitModeLabel[b.splitMode]} · จ่ายโดย{' '}
                            {payer ? payer.name : 'ยังไม่ระบุ'}
                          </Text>
                          {issues.length > 0 && (
                            <Text style={s.billIssueText}>
                              ⚠️ {issues.join(' · ')}
                            </Text>
                          )}
                        </View>
                        <Text style={s.billRowTotal}>{baht(bd.total)}</Text>
                        <Text style={s.chevron}>›</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          )}
        </StepperRow>

        {/* ขั้น 3: สรุป/โอน */}
        <StepperRow
          s={s}
          stepNumber={3}
          status={hasCompleteBill && totals ? 'active' : 'locked'}
          prevDone={hasCompleteBill}
          isLast
        >
          {!hasCompleteBill || !totals ? (
            <LockedCard
              s={s}
              title="3. สรุป/โอน"
              desc="เพิ่มบิลที่สมบูรณ์อย่างน้อย 1 บิล เพื่อดูยอดรวมและรายการโอนพร้อมเพย์"
            />
          ) : (
            <View style={s.summaryCard}>
              <View style={s.sectionHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={s.sectionTitle}>3. สรุป/โอน</Text>
                  <Text style={s.sectionSub}>อัปเดตยอดและคู่โอนพร้อมเพย์อัตโนมัติ</Text>
                </View>
              </View>

              <View style={s.summaryStats}>
                <View style={s.statBox}>
                  <Text style={s.statLabel}>ยอดรวมทั้งหมด</Text>
                  <Text style={s.statValue}>{baht(totals.grandTotal)}</Text>
                </View>
                <View style={s.statBox}>
                  <Text style={s.statLabel}>รายการโอน</Text>
                  <Text style={s.statValue}>
                    {transfers.length === 0
                      ? 'ลงตัวแล้ว'
                      : `${transfers.length} รายการ`}
                  </Text>
                </View>
              </View>

              <Pressable
                style={s.primaryBtn}
                onPress={() => router.push('/summary' as never)}
                accessibilityRole="button"
                accessibilityLabel="ดูสรุปและโอนพร้อมเพย์"
              >
                <Text style={s.primaryBtnText}>ดูสรุป & โอนพร้อมเพย์ →</Text>
              </Pressable>
            </View>
          )}
        </StepperRow>
      </View>
    </ScrollView>
  );
}

type Styles = ReturnType<typeof makeStyles>;

type StepStatus = 'done' | 'active' | 'locked';

function StepperRow({
  s,
  stepNumber,
  status,
  isFirst = false,
  isLast = false,
  prevDone = false,
  children,
}: Readonly<{
  s: Styles;
  stepNumber: number;
  status: StepStatus;
  isFirst?: boolean;
  isLast?: boolean;
  prevDone?: boolean;
  children: ReactNode;
}>) {
  return (
    <View style={s.stepperRow}>
      <View style={s.railCol}>
        {isFirst ? (
          <View style={s.railTopSpacer} />
        ) : (
          <View style={[s.railLineTop, prevDone && s.railLineDone]} />
        )}
        <View
          style={[
            s.railBadge,
            status === 'done' && s.railBadgeDone,
            status === 'active' && s.railBadgeActive,
            status === 'locked' && s.railBadgeLocked,
          ]}
        >
          <Text
            style={[
              s.railBadgeText,
              status === 'locked' && s.railBadgeTextLocked,
            ]}
          >
            {status === 'done' ? '✓' : String(stepNumber)}
          </Text>
        </View>
        {!isLast && (
          <View
            style={[s.railLineBottom, status === 'done' && s.railLineDone]}
          />
        )}
      </View>
      <View style={[s.stepCardCol, !isLast && s.stepCardColGap]}>
        {children}
      </View>
    </View>
  );
}

function LockedCard({
  s,
  title,
  desc,
}: Readonly<{ s: Styles; title: string; desc: string }>) {
  return (
    <View style={s.lockedCard}>
      <Text style={s.lockedIcon}>🔒</Text>
      <View style={{ flex: 1 }}>
        <Text style={s.lockedTitle}>{title}</Text>
        <Text style={s.lockedDesc}>{desc}</Text>
      </View>
    </View>
  );
}

const makeStyles = (c: Palette) =>
  StyleSheet.create({
    container: { flex: 1, backgroundColor: c.bg },
    content: { padding: 16, gap: 14, paddingBottom: 32 },

    // ---- Top bar ----
    topBar: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 10,
    },
    pillBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 999,
      paddingHorizontal: 14,
      minHeight: 44,
      maxWidth: '68%',
    },
    pillBtnActive: {
      borderColor: c.good,
    },
    greenDot: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: c.good,
    },
    pillIcon: { fontSize: 16 },
    pillText: { color: c.text, fontSize: 14, fontWeight: '700' },
    resetBtn: {
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 999,
      paddingHorizontal: 14,
      minHeight: 44,
      justifyContent: 'center',
      alignItems: 'center',
    },
    resetBtnText: { color: c.danger, fontSize: 13, fontWeight: '700' },

    // ---- Vertical Left-Rail Stepper ----
    stepperList: {},
    stepperRow: {
      flexDirection: 'row',
      alignItems: 'stretch',
    },
    railCol: {
      width: 32,
      alignItems: 'center',
    },
    railTopSpacer: {
      height: 16,
    },
    railLineTop: {
      width: 2,
      height: 16,
      backgroundColor: c.border,
    },
    railLineBottom: {
      flex: 1,
      width: 2,
      backgroundColor: c.border,
    },
    railLineDone: {
      backgroundColor: c.good,
    },
    railBadge: {
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },
    railBadgeActive: {
      backgroundColor: c.primary,
    },
    railBadgeDone: {
      backgroundColor: c.good,
    },
    railBadgeLocked: {
      backgroundColor: c.cardAlt,
      borderWidth: 1,
      borderColor: c.border,
    },
    railBadgeText: {
      color: c.onPrimary,
      fontSize: 13,
      fontWeight: '800',
    },
    railBadgeTextLocked: {
      color: c.sub,
    },
    stepCardCol: {
      flex: 1,
      marginLeft: 10,
    },
    stepCardColGap: {
      paddingBottom: 14,
    },

    // ---- Cards ----
    card: {
      backgroundColor: c.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: c.border,
      padding: 16,
      gap: 12,
    },
    summaryCard: {
      backgroundColor: c.card,
      borderRadius: 16,
      borderWidth: 1.5,
      borderColor: c.primary,
      padding: 16,
      gap: 12,
    },
    lockedCard: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: c.card,
      borderRadius: 16,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: c.border,
      padding: 16,
      opacity: 0.72,
    },
    lockedIcon: { fontSize: 22 },
    lockedTitle: { color: c.text, fontSize: 15, fontWeight: '700' },
    lockedDesc: { color: c.sub, fontSize: 13, marginTop: 2 },

    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    sectionTitle: { color: c.text, fontSize: 16, fontWeight: '800' },
    sectionSub: { color: c.sub, fontSize: 12, marginTop: 1 },
    linkPill: {
      backgroundColor: c.cardAlt,
      borderRadius: 999,
      paddingHorizontal: 12,
      minHeight: 40,
      justifyContent: 'center',
    },
    linkPillText: { color: c.primary, fontSize: 13, fontWeight: '700' },

    // ---- Inputs & Chips ----
    input: {
      backgroundColor: c.cardAlt,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      paddingHorizontal: 14,
      paddingVertical: 12,
      minHeight: 48,
      color: c.text,
      fontSize: 15,
    },
    inputError: {
      borderColor: c.danger,
    },
    errorText: {
      color: c.danger,
      fontSize: 12,
      marginTop: 4,
    },
    fieldLabel: {
      color: c.sub,
      fontSize: 13,
      fontWeight: '700',
    },
    chipRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
    },
    chip: {
      backgroundColor: c.cardAlt,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 999,
      paddingHorizontal: 14,
      minHeight: 44,
      alignItems: 'center',
      justifyContent: 'center',
    },
    chipActive: {
      backgroundColor: c.primary,
      borderColor: c.primary,
    },
    chipText: {
      color: c.text,
      fontSize: 13,
      fontWeight: '700',
    },
    chipTextActive: {
      color: c.onPrimary,
    },

    collapseToggle: {
      alignSelf: 'flex-start',
      minHeight: 40,
      justifyContent: 'center',
    },
    collapseToggleText: {
      color: c.primary,
      fontSize: 13,
      fontWeight: '700',
    },
    ppWrap: { gap: 4 },

    // ---- Buttons ----
    primaryBtn: {
      backgroundColor: c.primary,
      borderRadius: 12,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    primaryBtnText: {
      color: c.onPrimary,
      fontSize: 15,
      fontWeight: '800',
    },
    secondaryBtn: {
      backgroundColor: c.cardAlt,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      minHeight: 48,
      alignItems: 'center',
      justifyContent: 'center',
      paddingHorizontal: 16,
    },
    secondaryBtnText: {
      color: c.text,
      fontSize: 14,
      fontWeight: '700',
    },
    btnDisabled: {
      opacity: 0.45,
    },

    // ---- Member chips ----
    memberList: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 8,
      paddingTop: 4,
    },
    memberChip: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: c.cardAlt,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      paddingLeft: 12,
      paddingRight: 4,
      minHeight: 44,
      gap: 6,
    },
    memberChipMain: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingVertical: 8,
    },
    memberChipName: {
      color: c.text,
      fontSize: 14,
      fontWeight: '700',
    },
    memberChipMeta: {
      color: c.sub,
      fontSize: 12,
    },
    memberRemoveBtn: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },
    memberRemoveText: {
      color: c.sub,
      fontSize: 14,
      fontWeight: '700',
    },

    // ---- Bill list ----
    billList: {
      gap: 8,
      paddingTop: 4,
    },
    billRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      backgroundColor: c.cardAlt,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      padding: 12,
      minHeight: 56,
    },
    billRowIncomplete: {
      borderColor: c.food,
    },
    billRowTitle: {
      color: c.text,
      fontSize: 14,
      fontWeight: '700',
    },
    billRowMeta: {
      color: c.sub,
      fontSize: 12,
      marginTop: 2,
    },
    billIssueText: {
      color: c.food,
      fontSize: 12,
      fontWeight: '600',
      marginTop: 2,
    },
    billRowTotal: {
      color: c.text,
      fontSize: 15,
      fontWeight: '800',
    },
    chevron: {
      color: c.sub,
      fontSize: 20,
      fontWeight: '700',
    },

    // ---- Summary preview ----
    summaryStats: {
      flexDirection: 'row',
      gap: 10,
    },
    statBox: {
      flex: 1,
      backgroundColor: c.cardAlt,
      borderRadius: 12,
      padding: 12,
      gap: 4,
    },
    statLabel: {
      color: c.sub,
      fontSize: 12,
      fontWeight: '600',
    },
    statValue: {
      color: c.text,
      fontSize: 18,
      fontWeight: '800',
    },
  });
