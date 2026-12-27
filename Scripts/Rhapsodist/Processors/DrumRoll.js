/*
    Copyright 2020, 2026 David Healey

    This file is free software: you can redistribute it and/or modify
    it under the terms of the GNU General Public License as published by
    the Free Software Foundation, either version 3 of the License, or
    (at your option) any later version.

    This file is distributed in the hope that it will be useful,
    but WITHOUT ANY WARRANTY; without even the implied warranty of
    MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
    GNU General Public License for more details.

    You should have received a copy of the GNU General Public License
    along with This file. If not, see <http://www.gnu.org/licenses/>.
*/

/*
@description: Creates a tempo synced drum roll with octave shifting for left/right hits
@usage: Place in a container or sound generator's MIDI processor chain.
*/

Content.setWidth(750);
Content.setHeight(200);

const heldKeys = [];
const eventIds = Engine.createMidiList(); // Last event started on each note
const owners = Engine.createMidiList(); // Held key that started each note's event, or -1
const octaves = Engine.createMidiList();
octaves.fill(0);

reg channel = 1;
reg messageGain;
reg randomVelocity;
reg randomTiming;

//! btnMute
const btnMute = Content.addButton("Mute", 10, 10);

//! knbTempo
const knbTempo = Content.addKnob("Tempo", 160, 0);
knbTempo.set("mode", "TempoSync");

//! knbDynamic
const knbDynamic = Content.addKnob("Dynamic", 310, 0);
knbDynamic.setRange(1, 127, 1);

//! knbRandomVelocity
const knbRandomVelocity = Content.addKnob("RandomVelocity", 460, 0)
knbRandomVelocity.setRange(0, 50, 1);
knbRandomVelocity.set("tooltip", "Random value added to the dynamic when calculating velocity. Ranges from minus the full amount to plus half the amount, so hits lean softer.");
knbRandomVelocity.setControlCallback(onknbRandomVelocityControl);

inline function onknbRandomVelocityControl(component, value)
{
	randomVelocity = value;
}

//! RandomTiming
const RandomTiming = Content.addKnob("RandomTiming", 610, 0)
RandomTiming.set("mode", "Time");
RandomTiming.setRange(0, 50, 1);
RandomTiming.set("tooltip", "A +- Random value that will be added to the timer interval.");
RandomTiming.setControlCallback(onknbRandomTimingControl);

inline function onknbRandomTimingControl(component, value)
{
	randomTiming = value;
}

//! knbLowNote
const knbLowNote = Content.addKnob("LowNote", 10, 50);
knbLowNote.setRange(0, 127, 1);
knbLowNote.set("tooltip", "Lowest playable note");

//! knbOctave
const knbOctave = Content.addKnob("Octave", 160, 50);
knbOctave.setRange(0, 4, 1);
knbOctave.set("tooltip", "The octave shift for the right hand hits.");

//! tblDynamicCurve
const tblDynamicCurve = Content.addTable("DynamicCurve", 10, 120);
tblDynamicCurve.set("width", 128);
tblDynamicCurve.set("height", 65);

//! Functions
inline function: number getVelocity()
{
	local dynamicNorm = knbDynamic.getValueNormalized();
	local tableValue = tblDynamicCurve.getTableValue(dynamicNorm);
	local rand = Math.randInt(-randomVelocity, randomVelocity / 2 + 1);
	
	return Math.range(tableValue * 127 + rand, 1, 127);
}

inline function stopHit(note: number)
{
	if (owners.getValue(note) == -1)
		return;

	if (Synth.isArtificialEventActive(eventIds.getValue(note)))
		Synth.noteOffByEventId(eventIds.getValue(note));

	owners.setValue(note, -1);
}

function onNoteOn()
{
	if (btnMute.getValue())
		return;

	local n = Message.getNoteNumber();
	local v = getVelocity();

	channel = Message.getChannel();
	messageGain = Message.getGain();
	
	heldKeys.pushIfNotAlreadyThere(n);
	
	Message.ignoreEvent(true);
	
	stopHit(n);

	local eventId = Synth.playNoteWithStartOffset(channel, n, v, -1);
	eventIds.setValue(n, eventId);
	owners.setValue(n, n);
	octaves.setValue(n, 1);

	Synth.startTimer(Engine.getMilliSecondsForTempo(knbTempo.getValue()) / 1000);
}
 function onNoteOff()
{
	local n = Message.getNoteNumber();

	for (i = 0; i < 128; i++)
	{
		if (owners.getValue(i) == n)
			stopHit(i);
	}

	heldKeys.remove(n);

	if (!heldKeys.length)
		Synth.stopTimer();

	if (btnMute.getValue())
		return;

	local eventId = Synth.playNoteWithStartOffset(channel, n, knbDynamic.getValue(), 500);

	Synth.addVolumeFade(eventId, 0, -99);
	Synth.addVolumeFade(eventId, 50, messageGain + Math.randInt(-3, 3));
	Synth.noteOffByEventId(eventId);
}
 function onController()
{
	
}
 function onTimer()
{
	local rightRoot = knbLowNote.getValue() + knbOctave.getValue() * 12;

	for (i = 0; i < heldKeys.length; i++)
	{
		local n = heldKeys[i];
		local octaveShift = octaves.getValue(n);

		if (n >= rightRoot)
			n = knbLowNote.getValue() + n - rightRoot;			
		
		local noteToPlay = n + (octaveShift * knbOctave.getValue() * 12);

		stopHit(noteToPlay);

		local velocity = getVelocity();
		local eventId = Synth.playNoteWithStartOffset(channel, noteToPlay, velocity, -1);

		Synth.addVolumeFade(eventId, 0, -99);
		Synth.addVolumeFade(eventId, 50, messageGain + Math.randInt(-3, 3));
		Synth.addPitchFade(eventId, 0, 0, Math.randInt(-10, 10));

		eventIds.setValue(noteToPlay, eventId);
		owners.setValue(noteToPlay, heldKeys[i]);
		octaves.setValue(heldKeys[i], 1 - octaveShift);
	}

	local t = Engine.getMilliSecondsForTempo(knbTempo.getValue()) + Math.randInt(-randomTiming, randomTiming + 1);
	Synth.startTimer(t / 1000);
}
 function onControl(number, value)
{
	
}
 