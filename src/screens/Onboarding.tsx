import { useState } from "react";
import { ArrowLeft, Plus, X } from "lucide-react";
import { Hero, Speech } from "../components/Hero";
import { MemberForm } from "../components/MemberForm";
import {
  Button,
  Chip,
  ErrorText,
  Field,
  Input,
  Sheet,
  cx,
} from "../components/ui";
import { createFamily, joinFamily } from "../lib/api";
import { t, useLang, type Key } from "../lib/i18n";
import { supabase } from "../lib/supabase";
import type { MemberColor, NewMember } from "../lib/types";
import { useStore } from "../store";

const COLORS: MemberColor[] = ["sky", "coral", "mint", "lilac", "sand"];
const LIFESTYLE = [
  "no_debt",
  "travel",
  "home",
  "education",
  "pension",
  "parents",
] as const;
const CONCERNS = ["disappears", "debt", "cant_save", "big_expense"] as const;

/** "Build your family": everyone added shows up as a hero, standing together. */
export function Onboarding() {
  useLang();
  const { reload } = useStore();
  const [step, setStep] = useState<
    "start" | "join" | "you" | "family" | "life" | "concern"
  >("start");
  const [members, setMembers] = useState<NewMember[]>([]);
  const [familyName, setFamilyName] = useState("");
  const [lifestyle, setLifestyle] = useState<string[]>([]);
  const [concern, setConcern] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function run(work: () => Promise<void>, message: Key) {
    setBusy(true);
    setError("");
    try {
      await work();
      await reload();
    } catch {
      setError(t(message));
      setBusy(false);
    }
  }

  const back = {
    join: "start",
    you: "start",
    family: "you",
    life: "family",
    concern: "life",
  } as const;
  const title =
    step === "start" || step === "join" ? "Lootka" : t(`ob.${step}.title`);

  return (
    <div className={cx("h-full overflow-y-auto", step === "you" && "bg-stage")}>
      <div className="mx-auto flex min-h-full max-w-md flex-col gap-4 p-4 pt-[max(1rem,env(safe-area-inset-top))]">
        <div className="flex min-h-11 items-center gap-1">
          {step !== "start" && (
            <Button
              variant="ghost"
              className="-ml-2 px-2"
              aria-label={t("common.back")}
              onClick={() => setStep(back[step])}
            >
              <ArrowLeft size={20} />
            </Button>
          )}
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        </div>

        {step === "start" && (
          <div className="flex flex-1 flex-col justify-center gap-3">
            <p className="mb-4 text-muted-foreground">{t("app.tagline")}</p>
            <Button full onClick={() => setStep("you")}>
              {t("ob.start")}
            </Button>
            <Button full variant="outline" onClick={() => setStep("join")}>
              {t("ob.haveCode")}
            </Button>
            <Button
              variant="ghost"
              className="text-muted-foreground"
              onClick={() => void supabase.auth.signOut()}
            >
              {t("fam.signOut")}
            </Button>
          </div>
        )}

        {step === "join" && (
          <>
            <Field label={t("ob.code")}>
              <Input
                value={code}
                autoCapitalize="characters"
                autoComplete="off"
                onChange={(e) => setCode(e.target.value)}
              />
            </Field>
            <ErrorText>{error}</ErrorText>
            <Button
              full
              disabled={busy || code.trim().length < 6}
              onClick={() => run(() => joinFamily(code), "err.invite")}
            >
              {t("ob.join")}
            </Button>
          </>
        )}

        {step === "you" && (
          <>
            <MemberForm
              self
              big
              color="sky"
              submitLabel={t("common.next")}
              onSubmit={(m) => {
                setMembers([m, ...members.slice(1)]);
                setFamilyName((n) => n || m.name);
                setStep("family");
              }}
            />
          </>
        )}

        {step === "family" && (
          <>
            <p className="text-muted-foreground">{t("ob.family.sub")}</p>
            <div className="flex min-h-32 flex-wrap items-end justify-center gap-x-2 gap-y-4 p-4">
              {members.map((m, i) => (
                <div
                  key={i}
                  className="relative flex flex-col items-center gap-1"
                >
                  <Hero
                    character={m.character}
                    color={m.color}
                    moment={
                      i === 0 ? "wave" : i % 2 ? "join-right" : "join-left"
                    }
                  />
                  <span className="max-w-20 truncate text-xs font-medium">
                    {m.name}
                  </span>
                  {i > 0 && (
                    <button
                      type="button"
                      aria-label={`${t("common.remove")}: ${m.name}`}
                      onClick={() =>
                        setMembers(members.filter((_, j) => j !== i))
                      }
                      className="absolute -top-2 -right-2 flex size-7 items-center justify-center rounded-full border border-border bg-card"
                    >
                      <X size={14} />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {members.length < 5 && (
              <Button variant="outline" full onClick={() => setAdding(true)}>
                <Plus size={18} />
                {t("ob.family.add")}
              </Button>
            )}
            <Field label={t("ob.family.name")}>
              <Input
                value={familyName}
                onChange={(e) => setFamilyName(e.target.value)}
              />
            </Field>
            <div className="flex-1" />
            <Button
              full
              disabled={!familyName.trim()}
              onClick={() => setStep("life")}
            >
              {t("common.next")}
            </Button>
            {adding && (
              <Sheet
                title={t("ob.family.add")}
                onClose={() => setAdding(false)}
              >
                <MemberForm
                  color={
                    COLORS.find((c) => !members.some((m) => m.color === c)) ??
                    "sand"
                  }
                  submitLabel={t("common.add")}
                  onSubmit={(m) => {
                    setMembers([...members, m]);
                    setAdding(false);
                  }}
                />
              </Sheet>
            )}
          </>
        )}

        {step === "life" && (
          <>
            <p className="text-muted-foreground">{t("ob.life.sub")}</p>
            <div className="flex flex-wrap gap-2">
              {LIFESTYLE.map((l) => (
                <Chip
                  key={l}
                  on={lifestyle.includes(l)}
                  onClick={() =>
                    setLifestyle(
                      lifestyle.includes(l)
                        ? lifestyle.filter((x) => x !== l)
                        : lifestyle.length < 3
                          ? [...lifestyle, l]
                          : lifestyle,
                    )
                  }
                >
                  {t(`life.${l}`)}
                </Chip>
              ))}
            </div>
            <div className="flex-1" />
            <Button full onClick={() => setStep("concern")}>
              {t("common.next")}
            </Button>
          </>
        )}

        {step === "concern" && (
          <>
            <div className="flex flex-col gap-2">
              {CONCERNS.map((c) => (
                <Chip key={c} on={concern === c} onClick={() => setConcern(c)}>
                  {t(`concern.${c}`)}
                </Chip>
              ))}
            </div>
            <div className="flex-1" />
            <Speech>{t("home.empty")}</Speech>
            <ErrorText>{error}</ErrorText>
            <Button
              full
              disabled={busy || !concern}
              onClick={() =>
                run(
                  () =>
                    createFamily(
                      familyName.trim(),
                      lifestyle,
                      concern,
                      members,
                    ),
                  "err.generic",
                )
              }
            >
              {t("ob.finish")}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
