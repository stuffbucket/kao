package kaomoji

import (
	"testing"
)

func TestCanonLength(t *testing.T) {
	if len(Canon) != 12 {
		t.Fatalf("Canon has %d faces, want 12", len(Canon))
	}
}

func TestCanonMoodOrder(t *testing.T) {
	for i, f := range Canon {
		if f.Mood != Mood(i) {
			t.Errorf("Canon[%d].Mood = %v, want %v", i, f.Mood, Mood(i))
		}
	}
}

func TestCanonNonEmpty(t *testing.T) {
	for i, f := range Canon {
		if f.Primary == "" {
			t.Errorf("Canon[%d].Primary is empty", i)
		}
		if f.Fallback == "" {
			t.Errorf("Canon[%d].Fallback is empty", i)
		}
	}
}

func TestMoodString(t *testing.T) {
	tests := []struct {
		mood Mood
		want string
	}{
		{Affiliative, "Affiliative"},
		{Bashful, "Bashful"},
		{Delight, "Delight"},
		{Curious, "Curious"},
		{Surprised, "Surprised"},
		{Serious, "Serious"},
		{Concerned, "Concerned"},
		{Hurt, "Hurt"},
		{Strain, "Strain"},
		{Awkward, "Awkward"},
		{Skeptical, "Skeptical"},
		{Displeased, "Displeased"},
	}
	for _, tt := range tests {
		if got := tt.mood.String(); got != tt.want {
			t.Errorf("Mood(%d).String() = %q, want %q", tt.mood, got, tt.want)
		}
	}
}

func TestAll(t *testing.T) {
	all := All()
	if len(all) != 12 {
		t.Fatalf("All() returned %d faces, want 12", len(all))
	}
	for i, face := range all {
		if face != Canon[i].Primary {
			t.Errorf("All()[%d] = %q, want %q", i, face, Canon[i].Primary)
		}
	}
}

func TestForMood(t *testing.T) {
	for _, m := range AllMoods() {
		got := ForMood(m)
		want := Canon[m].Primary
		if got != want {
			t.Errorf("ForMood(%v) = %q, want %q", m, got, want)
		}
	}
}

func TestRandom(t *testing.T) {
	valid := make(map[string]bool)
	for _, f := range Canon {
		valid[f.Primary] = true
	}
	for range 100 {
		face := Random()
		if !valid[face] {
			t.Fatalf("Random() returned %q which is not in Canon", face)
		}
	}
}

func TestAllMoods(t *testing.T) {
	moods := AllMoods()
	if len(moods) != 12 {
		t.Fatalf("AllMoods() returned %d moods, want 12", len(moods))
	}
	for i, m := range moods {
		if m != Mood(i) {
			t.Errorf("AllMoods()[%d] = %v, want %v", i, m, Mood(i))
		}
	}
}
