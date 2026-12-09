import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Settings2,
  Sun,
  Sunset,
  Moon,
  Clock,
  Save,
  Info,
  Loader2,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import useAxiosSecure from "@/AllHooks/useAxiosSecure";
import Swal from "sweetalert2";

interface MealSetting {
  _id?: string;
  breakfastPrice: number;
  lunchPrice: number;
  dinnerPrice: number;
  autoLockHour: number;
  autoLockMinute: number;
  // 0 = lock on the meal day itself, 1 = lock on the day before the meal
  autoLockDayOffset: number;
  updatedAt?: string;
}

const formatTime12h = (hour: number, minute: number): string => {
  const safeHour = Math.max(0, Math.min(23, hour));
  const safeMinute = Math.max(0, Math.min(59, minute));
  const period = safeHour >= 12 ? "PM" : "AM";
  const h12 = safeHour % 12 === 0 ? 12 : safeHour % 12;
  return `${String(h12).padStart(2, "0")}:${String(safeMinute).padStart(2, "0")} ${period}`;
};

const lockDayLabel = (offset: number) =>
  offset === 1 ? "মিলের আগের দিন" : "মিলের দিন";

// e.g. "মিলের আগের দিন 09:00 PM"
const describeLock = (offset: number, hour: number, minute: number) =>
  `${lockDayLabel(offset)} ${formatTime12h(hour, minute)}`;

const formatDateTime = (iso?: string) => {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("bn-BD", {
      year: "numeric",
      month: "long",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "—";
  }
};

const MealSettingsPage = () => {
  const axiosSecure = useAxiosSecure();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [original, setOriginal] = useState<MealSetting | null>(null);

  const [breakfastPrice, setBreakfastPrice] = useState<number>(40);
  const [lunchPrice, setLunchPrice] = useState<number>(80);
  const [dinnerPrice, setDinnerPrice] = useState<number>(80);
  const [autoLockHour, setAutoLockHour] = useState<number>(21);
  const [autoLockMinute, setAutoLockMinute] = useState<number>(0);
  const [autoLockDayOffset, setAutoLockDayOffset] = useState<number>(1);

  const applySettings = (data: MealSetting) => {
    setOriginal(data);
    setBreakfastPrice(data.breakfastPrice);
    setLunchPrice(data.lunchPrice);
    setDinnerPrice(data.dinnerPrice);
    setAutoLockHour(data.autoLockHour);
    setAutoLockMinute(data.autoLockMinute);
    setAutoLockDayOffset(data.autoLockDayOffset ?? 1);
  };

  const fetchSettings = async () => {
    try {
      setLoading(true);
      const res = await axiosSecure.get("/meal-settings");
      const data: MealSetting = res.data?.data;
      if (data) applySettings(data);
    } catch (err: any) {
      Swal.fire(
        "ত্রুটি",
        err?.response?.data?.message || "সেটিংস লোড করতে ব্যর্থ",
        "error",
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettings();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isLockDirty =
    !!original &&
    (original.autoLockHour !== autoLockHour ||
      original.autoLockMinute !== autoLockMinute ||
      (original.autoLockDayOffset ?? 1) !== autoLockDayOffset);

  const isDirty = useMemo(() => {
    if (!original) return false;
    return (
      original.breakfastPrice !== breakfastPrice ||
      original.lunchPrice !== lunchPrice ||
      original.dinnerPrice !== dinnerPrice ||
      isLockDirty
    );
  }, [original, breakfastPrice, lunchPrice, dinnerPrice, isLockDirty]);

  const handleReset = () => {
    if (!original) return;
    applySettings(original);
  };

  const validate = (): string | null => {
    if (
      [breakfastPrice, lunchPrice, dinnerPrice].some(
        (v) => Number.isNaN(v) || v < 0,
      )
    ) {
      return "মিল রেট ০ বা তার বেশি একটি সংখ্যা হতে হবে";
    }
    if (
      Number.isNaN(autoLockHour) ||
      autoLockHour < 0 ||
      autoLockHour > 23 ||
      !Number.isInteger(autoLockHour)
    ) {
      return "ঘন্টা ০ থেকে ২৩ এর মধ্যে হতে হবে";
    }
    if (
      Number.isNaN(autoLockMinute) ||
      autoLockMinute < 0 ||
      autoLockMinute > 59 ||
      !Number.isInteger(autoLockMinute)
    ) {
      return "মিনিট ০ থেকে ৫৯ এর মধ্যে হতে হবে";
    }
    return null;
  };

  const handleSave = async () => {
    const err = validate();
    if (err) {
      Swal.fire("ভুল ইনপুট", err, "warning");
      return;
    }

    const confirm = await Swal.fire({
      title: "সেটিংস সেভ করবেন?",
      html: `
        <div style="text-align:left">
          <div><b>সকাল:</b> ৳${breakfastPrice}</div>
          <div><b>দুপুর:</b> ৳${lunchPrice}</div>
          <div><b>রাত:</b> ৳${dinnerPrice}</div>
          <div><b>অটো-লক:</b> ${describeLock(autoLockDayOffset, autoLockHour, autoLockMinute)}</div>
          ${
            isLockDirty
              ? `<div style="margin-top:10px;font-size:13px;color:#b45309">
                   নতুন নিয়মে যেসব দিনের লক টাইম ইতিমধ্যে পার হয়ে গেছে, সেগুলোর অপেক্ষমাণ (pending)
                   অর্ডার ১ মিনিটের মধ্যে অটো-লক হবে এবং ওয়ালেট থেকে টাকা কাটা হবে।
                 </div>`
              : ""
          }
        </div>
      `,
      icon: "question",
      showCancelButton: true,
      confirmButtonText: "হ্যাঁ, সেভ করুন",
      cancelButtonText: "বাতিল",
    });

    if (!confirm.isConfirmed) return;

    try {
      setSaving(true);
      const res = await axiosSecure.patch("/meal-settings", {
        breakfastPrice,
        lunchPrice,
        dinnerPrice,
        autoLockHour,
        autoLockMinute,
        autoLockDayOffset,
      });
      const data: MealSetting = res.data?.data;
      if (data) applySettings(data);

      Swal.fire({
        position: "top-end",
        icon: "success",
        title: "সেটিংস সফলভাবে আপডেট হয়েছে",
        showConfirmButton: false,
        timer: 1500,
      });
    } catch (err: any) {
      Swal.fire(
        "ত্রুটি",
        err?.response?.data?.message || "সেভ করতে ব্যর্থ",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  const lockDisplay = formatTime12h(autoLockHour, autoLockMinute);
  const lockFull = describeLock(autoLockDayOffset, autoLockHour, autoLockMinute);
  // Same-day lock at noon or later leaves the meal day open after breakfast /
  // lunch are already served — almost always a mistake (usually "previous day"
  // was meant).
  const sameDayLateWarning = autoLockDayOffset === 0 && autoLockHour >= 12;

  return (
    <div className="space-y-6 max-w-5xl mx-auto px-2 md:px-4 py-4">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="flex flex-col md:flex-row md:items-end md:justify-between gap-3"
      >
        <div>
          <div className="flex items-center gap-3 mb-1">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Settings2 className="w-5 h-5 text-primary" />
            </div>
            <h1 className="text-2xl md:text-3xl font-bold font-display text-gradient">
              মিল সেটিংস
            </h1>
          </div>
          <p className="text-sm text-muted-foreground">
            মিলের রেট এবং অটো-লক টাইম এখান থেকে পরিবর্তন করুন।
          </p>
        </div>

        <div className="text-xs text-muted-foreground">
          সর্বশেষ আপডেট: {formatDateTime(original?.updatedAt)}
        </div>
      </motion.div>

      {/* Info banner */}
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.05, duration: 0.4 }}
        className="glass border border-border/60 rounded-2xl p-4 md:p-5 flex gap-3"
      >
        <div className="w-9 h-9 shrink-0 rounded-xl bg-accent/15 flex items-center justify-center">
          <Info className="w-4 h-4 text-accent" />
        </div>
        <div className="text-sm text-muted-foreground leading-relaxed">
          <p className="text-foreground font-semibold mb-1">কীভাবে কাজ করে?</p>
          <p>
            যেকোনো দিনের মিল{" "}
            <span className="text-primary font-bold">{lockFull}</span>{" "}
            -এ স্বয়ংক্রিয়ভাবে লক হয়ে যাবে (Bangladesh Time)। এর আগে পর্যন্ত
            ব্যবহারকারী ঐ দিনের মিল অর্ডার বা পরিবর্তন করতে পারবে। লক হওয়ার পর
            ওয়ালেট থেকে টাকা কেটে নেওয়া হবে এবং আর পরিবর্তন করা যাবে না। আপনি
            যেকোনো সময় এই অটো-লক টাইম পরিবর্তন করতে পারবেন।
          </p>
        </div>
      </motion.div>

      {/* Meal Prices Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.4 }}
        className="glass border border-border/60 rounded-3xl p-5 md:p-6"
      >
        <div className="flex items-center gap-2 mb-5">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
            <span className="text-primary text-lg">৳</span>
          </div>
          <div>
            <h2 className="text-lg font-bold">মিল রেট</h2>
            <p className="text-xs text-muted-foreground">
              প্রতি মিলের ইউনিট প্রাইস (টাকায়)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {/* Breakfast */}
          <div className="rounded-2xl border border-border/60 bg-linear-to-b from-card to-background p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-9 h-9 rounded-xl bg-orange-500/15 flex items-center justify-center">
                <Sun className="w-4 h-4 text-orange-500" />
              </div>
              <div>
                <p className="font-bold text-sm">সকাল (Breakfast)</p>
                <p className="text-[11px] text-muted-foreground">
                  বর্তমান: ৳{original?.breakfastPrice ?? 0}
                </p>
              </div>
            </div>
            <label className="text-xs font-bold text-muted-foreground mb-1 block">
              মূল্য (৳)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                ৳
              </span>
              <Input
                type="number"
                min={0}
                step={1}
                value={Number.isNaN(breakfastPrice) ? "" : breakfastPrice}
                onChange={(e) => setBreakfastPrice(Number(e.target.value))}
                className="pl-8"
              />
            </div>
          </div>

          {/* Lunch */}
          <div className="rounded-2xl border border-border/60 bg-linear-to-b from-card to-background p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-9 h-9 rounded-xl bg-primary/15 flex items-center justify-center">
                <Sunset className="w-4 h-4 text-primary" />
              </div>
              <div>
                <p className="font-bold text-sm">দুপুর (Lunch)</p>
                <p className="text-[11px] text-muted-foreground">
                  বর্তমান: ৳{original?.lunchPrice ?? 0}
                </p>
              </div>
            </div>
            <label className="text-xs font-bold text-muted-foreground mb-1 block">
              মূল্য (৳)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                ৳
              </span>
              <Input
                type="number"
                min={0}
                step={1}
                value={Number.isNaN(lunchPrice) ? "" : lunchPrice}
                onChange={(e) => setLunchPrice(Number(e.target.value))}
                className="pl-8"
              />
            </div>
          </div>

          {/* Dinner */}
          <div className="rounded-2xl border border-border/60 bg-linear-to-b from-card to-background p-5">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-9 h-9 rounded-xl bg-indigo-500/15 flex items-center justify-center">
                <Moon className="w-4 h-4 text-indigo-500" />
              </div>
              <div>
                <p className="font-bold text-sm">রাত (Dinner)</p>
                <p className="text-[11px] text-muted-foreground">
                  বর্তমান: ৳{original?.dinnerPrice ?? 0}
                </p>
              </div>
            </div>
            <label className="text-xs font-bold text-muted-foreground mb-1 block">
              মূল্য (৳)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                ৳
              </span>
              <Input
                type="number"
                min={0}
                step={1}
                value={Number.isNaN(dinnerPrice) ? "" : dinnerPrice}
                onChange={(e) => setDinnerPrice(Number(e.target.value))}
                className="pl-8"
              />
            </div>
          </div>
        </div>
      </motion.div>

      {/* Auto-lock Time Card */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15, duration: 0.4 }}
        className="glass border border-border/60 rounded-3xl p-5 md:p-6"
      >
        <div className="flex items-center gap-2 mb-5">
          <div className="w-9 h-9 rounded-xl bg-primary/10 flex items-center justify-center">
            <Clock className="w-5 h-5 text-primary" />
          </div>
          <div>
            <h2 className="text-lg font-bold">অটো-লক টাইম</h2>
            <p className="text-xs text-muted-foreground">
              কোন দিন এবং কয়টায় মিল অটো-লক হবে (Bangladesh Time)
            </p>
          </div>
        </div>

        {/* Lock day */}
        <div className="mb-5">
          <label className="text-xs font-bold text-muted-foreground mb-2 block">
            কোন দিন লক হবে?
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                value: 1,
                title: "মিলের আগের দিন",
                hint: "যেমন: ১০ তারিখের মিল ৯ তারিখ রাতে লক হবে",
              },
              {
                value: 0,
                title: "মিলের দিন",
                hint: "যেমন: ১০ তারিখের মিল ১০ তারিখ ভোরে লক হবে",
              },
            ].map((opt) => {
              const active = autoLockDayOffset === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setAutoLockDayOffset(opt.value)}
                  className={`text-left rounded-2xl border p-4 transition-all ${
                    active
                      ? "border-primary bg-primary/10 ring-2 ring-primary/30"
                      : "border-border bg-card hover:border-primary/50"
                  }`}
                >
                  <p className={`font-bold text-sm ${active ? "text-primary" : ""}`}>
                    {active ? "● " : "○ "}
                    {opt.title}
                  </p>
                  <p className="text-[11px] text-muted-foreground mt-1">{opt.hint}</p>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end">
          {/* Hour */}
          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1 block">
              ঘন্টা (০ - ২৩)
            </label>
            <Input
              type="number"
              min={0}
              max={23}
              step={1}
              value={Number.isNaN(autoLockHour) ? "" : autoLockHour}
              onChange={(e) => setAutoLockHour(Number(e.target.value))}
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              উদাহরণ: রাত ৯টা = ২১, রাত ১০টা = ২২, ভোর ৪টা = ৪
            </p>
          </div>

          {/* Minute */}
          <div>
            <label className="text-xs font-bold text-muted-foreground mb-1 block">
              মিনিট (০ - ৫৯)
            </label>
            <Input
              type="number"
              min={0}
              max={59}
              step={1}
              value={Number.isNaN(autoLockMinute) ? "" : autoLockMinute}
              onChange={(e) => setAutoLockMinute(Number(e.target.value))}
            />
            <p className="text-[11px] text-muted-foreground mt-1">
              মিনিট ০ থেকে ৫৯
            </p>
          </div>

          {/* Live preview */}
          <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4">
            <p className="text-[11px] text-muted-foreground mb-1 font-bold uppercase tracking-wider">
              বর্তমান অটো-লক
            </p>
            <p className="text-2xl font-display font-bold text-primary">
              {lockDisplay}
            </p>
            <p className="text-[11px] text-muted-foreground mt-1">
              {lockDayLabel(autoLockDayOffset)} এই সময়ে মিল অটো-লক হবে; এর আগে
              পর্যন্ত অর্ডার করা যাবে
            </p>
          </div>
        </div>

        {sameDayLateWarning && (
          <div className="mt-4 rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-amber-700 dark:text-amber-400">
            ⚠️ "মিলের দিন" {lockDisplay} বেছে নিলে ঐ দিনের সকাল/দুপুরের খাবার
            হয়ে যাওয়ার পরেও ঐ দিনের মিল অর্ডার দেওয়া যাবে। আগের রাতে লক করতে
            চাইলে উপরে <b>"মিলের আগের দিন"</b> সিলেক্ট করুন।
          </div>
        )}

        {/* Quick presets */}
        <div className="mt-5">
          <p className="text-xs font-bold text-muted-foreground mb-2">
            দ্রুত প্রিসেট:
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              { label: "আগের দিন রাত ৮:০০", d: 1, h: 20, m: 0 },
              { label: "আগের দিন রাত ৯:০০", d: 1, h: 21, m: 0 },
              { label: "আগের দিন রাত ১০:০০", d: 1, h: 22, m: 0 },
              { label: "আগের দিন রাত ১১:০০", d: 1, h: 23, m: 0 },
              { label: "মিলের দিন ভোর ৪:০০", d: 0, h: 4, m: 0 },
              { label: "মিলের দিন ভোর ৫:০০", d: 0, h: 5, m: 0 },
            ].map((p) => {
              const active =
                autoLockDayOffset === p.d &&
                autoLockHour === p.h &&
                autoLockMinute === p.m;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setAutoLockDayOffset(p.d);
                    setAutoLockHour(p.h);
                    setAutoLockMinute(p.m);
                  }}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    active
                      ? "bg-primary text-primary-foreground border-primary shadow-sm"
                      : "bg-card text-foreground border-border hover:border-primary/50 hover:text-primary"
                  }`}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>
      </motion.div>

      {/* Action Bar */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.4 }}
        className="sticky bottom-2 glass border border-border/60 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="text-xs text-muted-foreground">
          {isDirty ? (
            <span className="text-amber-500 font-bold">
              • আপনার কিছু পরিবর্তন আছে যা সেভ করা হয়নি
            </span>
          ) : (
            <span>সব পরিবর্তন সেভ করা আছে</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={handleReset}
            disabled={!isDirty || saving}
          >
            <RotateCcw className="w-4 h-4" />
            রিসেট
          </Button>
          <Button
            variant="hero"
            onClick={handleSave}
            disabled={!isDirty || saving}
          >
            {saving ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Save className="w-4 h-4" />
            )}
            {saving ? "সেভ হচ্ছে..." : "সেভ করুন"}
          </Button>
        </div>
      </motion.div>
    </div>
  );
};

export default MealSettingsPage;
