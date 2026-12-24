import AoHLean.CSP.UCS29REG

/-! Proposed GCP10 geometry bridge. Compilation in the registered UCS project
is required; the authoring environment did not contain Lean. -/
namespace AoH.CSP.GCP10A
open BigOperators
set_option autoImplicit false

variable {E V : Type} [Fintype E] [DecidableEq V]

theorem shared_shift_invisible (a b : E → V) (w : E → ℚ)
    (x : V → ℚ) (c : ℚ) (i : V) :
    R03.graphL a b w (fun j => x j + c) i = R03.graphL a b w x i := by
  rw [UCS29D.graphL_add_state a b w x (fun _ => c) i, R03.graphL_constant a b w c i, add_zero]

theorem centered_preserves_curvature (a b : E → V) (w : E → ℚ)
    (x : V → ℚ) (mu : ℚ) (i : V) :
    R03.graphL a b w (fun j => x j - mu) i = R03.graphL a b w x i := by
  rw [R04.graphL_sub_state a b w x (fun _ => mu) i, R03.graphL_constant a b w mu i, sub_zero]

theorem reference_difference_curvature (a b : E → V) (w : E → ℚ)
    (x ref : V → ℚ) (i : V) :
    R03.graphL a b w (fun j => x j - ref j) i =
      R03.graphL a b w x i - R03.graphL a b w ref i := by
  exact R04.graphL_sub_state a b w x ref i

-- Independent node and graph eligibility for a reference review.
def VectorEnvelope (a b : E → V) (w : E → ℚ) (d : V → ℚ)
    (nodeBound graphBound : ℚ) : Prop :=
  (∀ i, |d i| ≤ nodeBound) ∧ R04.curvatureBound a b w d graphBound

theorem vector_envelope_nodes (a b : E → V) (w : E → ℚ) (d : V → ℚ)
    (n g : ℚ) (h : VectorEnvelope a b w d n g) (i : V) : |d i| ≤ n := h.1 i

theorem vector_envelope_graph (a b : E → V) (w : E → ℚ) (d : V → ℚ)
    (n g : ℚ) (h : VectorEnvelope a b w d n g) :
    R04.curvatureBound a b w d g := h.2

theorem vector_envelope_transport (a b : E → V) (w : E → ℚ)
    (T : (V → ℚ) → V → ℚ) (d : V → ℚ) (n c gain : ℚ)
    (hc : 0 ≤ c) (cert : R04.gainBound a b w T gain)
    (h : VectorEnvelope a b w d n c) :
    R04.curvatureBound a b w (T d) (gain*c) :=
  cert d c hc h.2

end AoH.CSP.GCP10A
