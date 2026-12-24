import AoHLean.CSP.GCP10C

/-! Six deployment profiles instantiate the same conditional policy.
A profile name does not prove an actual graph or telemetry valid. -/
namespace AoH.CSP.GCP10D
set_option autoImplicit false

inductive Profile
  | power | banking | water | telecom | industry | integrated
  deriving DecidableEq, Repr

def profilePriority (_p : Profile) (hard original review watch : Bool) : Bool :=
  GCP10C.priority hard original review watch

theorem all_profiles_preserve_hard (p : Profile) (o r w : Bool) :
    profilePriority p true o r w = true :=
  GCP10C.hard_priority o r w

theorem all_profiles_preserve_watch (p : Profile) (h o r : Bool) :
    profilePriority p h o r true = true :=
  GCP10C.watch_priority h o r

-- When invalid or outside eligibility, publish no statistical result.
def assess (valid eligible : Bool) (answer : Bool) : Option Bool :=
  if valid && eligible then some answer else none

theorem invalid_withheld (e a : Bool) : assess false e a = none := by
  simp [assess]

theorem uncalibrated_withheld (v a : Bool) : assess v false a = none := by
  cases v <;> simp [assess]

theorem eligible_assessment (a : Bool) : assess true true a = some a := by
  simp [assess]

end AoH.CSP.GCP10D
