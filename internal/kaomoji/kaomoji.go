package kaomoji

import "math/rand/v2"

// Mood represents an emotional state in the kaomoji canon.
type Mood int

const (
	Affiliative Mood = iota
	Bashful
	Delight
	Curious
	Surprised
	Serious
	Concerned
	Hurt
	Strain
	Awkward
	Skeptical
	Displeased
)

var labels = [...]string{
	"Affiliative", "Bashful", "Delight", "Curious",
	"Surprised", "Serious", "Concerned", "Hurt",
	"Strain", "Awkward", "Skeptical", "Displeased",
}

func (m Mood) String() string { return labels[m] }

// Face represents a kaomoji with primary and fallback forms.
type Face struct {
	Mood     Mood
	Primary  string
	Fallback string
}

// Canon is the 12-face Unicode+ kaomoji set.
var Canon = [...]Face{
	{Affiliative, "\uff08\uff3e\u203f\uff3e\uff09", "\uff08\uff3e\uff3f\uff3e\uff09"},
	{Bashful, "\uff08\uff3e\u1d17\uff3e\uff1b\uff09", "\uff08\uff3e\uff3f\uff3e\uff1b\uff09"},
	{Delight, "\uff08\uff3e\u25bd\uff3e\uff09", "\uff08\uff3e\uff2f\uff3e\uff09"},
	{Curious, "\uff08\u2022\uff3f\u2022\uff09", "\uff08\u30fb\uff3f\u30fb\uff09"},
	{Surprised, "\uff08\u2299o\u2299\uff09", "\uff08\uff9fo\uff9f\uff09"},
	{Serious, "\uff08\uffe3\uff3f\uffe3\uff09", "\uff08\uff0d\uff3f\uff0d\uff09"},
	{Concerned, "\uff08\u00b4\uff65\uff3f\uff65\uff09", "\uff08\u00b4\uff3f\uff40\uff09"},
	{Hurt, "\uff08\uff1b\ufe4f\uff1b\uff09", "\uff08\uff1b\uff3f\uff1b\uff09"},
	{Strain, "\uff08\uff1e\ufe4f\uff1c\uff09", "\uff08\uff1e\uff3f\uff1c\uff09"},
	{Awkward, "\uff08\uff5e\ufe4f\uff5e\uff09", "\uff08\uff5e\uff3f\uff5e\uff09"},
	{Skeptical, "\uff08\u00ac\u203f\u00ac\uff09", "\uff08\u00ac\uff3f\u00ac\uff09"},
	{Displeased, "\uff08\uff40\ufe3f\u00b4\uff09", "\uff08\uff40\uff3f\u00b4\uff09"},
}

// All returns all 12 primary faces.
func All() []string {
	out := make([]string, len(Canon))
	for i, f := range Canon {
		out[i] = f.Primary
	}
	return out
}

// ForMood returns the primary face for a mood.
func ForMood(m Mood) string {
	return Canon[m].Primary
}

// Random returns a random primary face.
func Random() string {
	return Canon[rand.IntN(len(Canon))].Primary
}

// AllMoods returns all mood values.
func AllMoods() []Mood {
	moods := make([]Mood, len(Canon))
	for i := range Canon {
		moods[i] = Mood(i)
	}
	return moods
}
