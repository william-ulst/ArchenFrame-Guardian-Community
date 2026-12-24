import AoHLean.CSP.GCP10A

/-! Exact rational conditional bounds, not floating-point implementation
verification. -/
namespace AoH.CSP.GCP10B
set_option autoImplicit false

def ewma (m z : ℚ) : ℚ := (18/25 : ℚ)*m + (7/25 : ℚ)*z

theorem ewma_invariant (m z M : ℚ) (hm : |m| ≤ M) (hz : |z| ≤ M) :
    |ewma m z| ≤ M := by
  have hm' := abs_le.mp hm
  have hz' := abs_le.mp hz
  apply abs_le.mpr
  unfold ewma
  constructor <;> linarith [hm'.1, hm'.2, hz'.1, hz'.2]

def energyStep (e r2 : ℚ) : ℚ := (17/25 : ℚ)*e + (8/25 : ℚ)*r2

theorem energy_invariant (e r2 M : ℚ) (he : 0 ≤ e ∧ e ≤ M)
    (hr : 0 ≤ r2 ∧ r2 ≤ M) :
    0 ≤ energyStep e r2 ∧ energyStep e r2 ≤ M := by
  unfold energyStep
  constructor <;> linarith [he.1,he.2,hr.1,hr.2]

def cusum (c z : ℚ) : ℚ := max 0 ((9/10 : ℚ)*c + z - (1/2 : ℚ))

theorem cusum_nonnegative (c z : ℚ) : 0 ≤ cusum c z := by
  exact le_max_left _ _

-- Bound holds for either signed channel (+z or -z) when |z| ≤ M.
theorem cusum_invariant (c z M : ℚ) (hM : 0 ≤ M)
    (hc : c ≤ 10*M) (hz : |z| ≤ M) : 0 ≤ cusum c z ∧ cusum c z ≤ 10*M := by
  constructor
  · exact cusum_nonnegative c z
  · unfold cusum
    apply max_le
    · linarith
    · have hz' := (abs_le.mp hz).2
      linarith

def cusumRun (z : ℕ → ℚ) : ℕ → ℚ
  | 0 => 0
  | n+1 => cusum (cusumRun z n) (z n)

theorem cusum_prefix (z : ℕ → ℚ) (M : ℚ)
    (hM : 0 ≤ M) (hz : ∀ n, |z n| ≤ M) (n : ℕ) :
    0 ≤ cusumRun z n ∧ cusumRun z n ≤ 10*M := by
  induction n with
  | zero =>
    change 0 ≤ (0 : ℚ) ∧ 0 ≤ 10*M
    constructor <;> linarith
  | succ n ih =>
    exact cusum_invariant (cusumRun z n) (z n) M hM ih.2 (hz n)

theorem forecast_residual_bound (x pred X P : ℚ)
    (hx : |x| ≤ X) (hp : |pred| ≤ P) : |x-pred| ≤ X+P := by
  have hx' := abs_le.mp hx
  have hp' := abs_le.mp hp
  apply abs_le.mpr
  constructor <;> linarith [hx'.1,hx'.2,hp'.1,hp'.2]

end AoH.CSP.GCP10B
