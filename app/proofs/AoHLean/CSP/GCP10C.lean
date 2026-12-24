import AoHLean.CSP.GCP10B

/-! Abstract priority and evidence retention. Inputs are predicates, not
validated observations or physical recovery findings. -/
namespace AoH.CSP.GCP10C
set_option autoImplicit false

def priority (hard original inReview watch : Bool) : Bool :=
  hard || watch || (original && !inReview)

def evidence (raw watch : Bool) : Bool := raw || watch

def reviewFlag (raw watch high : Bool) : Bool := evidence raw watch && !high

theorem hard_priority (o r w : Bool) : priority true o r w = true := by
  simp [priority]

theorem watch_priority (h o r : Bool) : priority h o r true = true := by
  cases h <;> simp [priority]

theorem no_added_priority_without_watch (o r : Bool)
    (hp : priority false o r false = true) : o = true := by
  cases o <;> cases r <;> simp_all [priority]

theorem raw_retained (w : Bool) : evidence true w = true := by
  simp [evidence]

theorem priority_or_review (h o r w : Bool) :
    priority h o r w = true ∨ reviewFlag true w (priority h o r w) = true := by
  cases h <;> cases o <;> cases r <;> cases w <;>
    decide

theorem watch_or_review (raw h o r : Bool) :
    priority h o r true = true ∨ reviewFlag raw true (priority h o r true) = true := by
  exact Or.inl (watch_priority h o r)

theorem no_review_with_priority (raw w : Bool) : reviewFlag raw w true = false := by
  simp [reviewFlag]

-- Eight-reading non-self-extending watch clock; entry sample itself is not a trigger.
def watchStep (entered : Bool) (remaining : ℕ) : ℕ :=
  if entered then 8 else remaining - 1

def watchTrigger (entered fresh : Bool) (remaining : ℕ) : Bool :=
  !entered && decide (0 < remaining) && fresh

theorem watch_bounded (entered : Bool) (n : ℕ) (hn : n ≤ 8) :
    watchStep entered n ≤ 8 := by
  cases entered
  · change n-1 ≤ 8
    omega
  · simp [watchStep]

theorem entry_cannot_trigger (fresh : Bool) (n : ℕ) :
    watchTrigger true fresh n = false := by simp [watchTrigger]

theorem zero_watch_cannot_trigger (fresh : Bool) :
    watchTrigger false fresh 0 = false := by simp [watchTrigger]

theorem watch_decrements (n : ℕ) : watchStep false n = n-1 := by
  simp [watchStep]

end AoH.CSP.GCP10C
