/*
    Copyright 2026 David Healey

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
    Velocity Dynamics Modulator (Script Time Variant Modulator)

    Velocity below Value snaps the output down to velocity / 2, velocity
    above Value snaps it up to Value + velocity / 2. The snap is eased over
    Attack, then the output returns to Value at the Smooth Up / Smooth Down
    rate. The Response Table shapes the final output.

    With Poly off, legato notes don't trigger the attack. With Poly on,
    every note does.

    Bypass Snap disables the velocity snap; the output just follows Value.
*/

Content.setWidth(750);
Content.setHeight(200);

reg attackMs = 10.0;
reg smoothUpMs = 200.0;
reg smoothDownMs = 200.0;
reg value = 64.0;
reg currentValue = 64.0;
reg snapTarget = 64.0;
reg isAttacking = false;
reg smootherXAttack = 0.0;
reg smootherXUp = 0.0;
reg smootherXDown = 0.0;
reg controlSampleRate = 44100.0;
reg polyMode = false;

//! knbAttack
const knbAttack = Content.addKnob("Attack", 10, 0);
knbAttack.set("text", "Attack");
knbAttack.setRange(0, 500, 1);
knbAttack.set("defaultValue", 10);
knbAttack.set("suffix", " ms");
knbAttack.set("tooltip", "Glide time to the velocity target at note start (0 = Disabled).");
knbAttack.setControlCallback(onAttackControl);

inline function onAttackControl(component, newValue)
{
    attackMs = newValue;
    updateSmootherCoefficients();
}

//! knbSmoothUp
const knbSmoothUp = Content.addKnob("SmoothUp", 160, 0);
knbSmoothUp.set("text", "Smooth Up");
knbSmoothUp.setRange(0, 2000, 1);
knbSmoothUp.set("defaultValue", 200);
knbSmoothUp.set("suffix", " ms");
knbSmoothUp.setControlCallback(onSmoothUpControl);

inline function onSmoothUpControl(component, newValue)
{
    smoothUpMs = newValue;
    updateSmootherCoefficients();
}

//! knbSmoothDown
const knbSmoothDown = Content.addKnob("SmoothDown", 310, 0);
knbSmoothDown.set("text", "Smooth Down");
knbSmoothDown.setRange(0, 2000, 1);
knbSmoothDown.set("defaultValue", 200);
knbSmoothDown.set("suffix", " ms");
knbSmoothDown.setControlCallback(onSmoothDownControl);

inline function onSmoothDownControl(component, newValue)
{
    smoothDownMs = newValue;
    updateSmootherCoefficients();
}

//! knbSmoothValue
const knbValue = Content.addKnob("Value", 460, 0);
knbValue.set("text", "Value");
knbValue.setRange(0, 127, 1);
knbValue.set("defaultValue", 64);
knbValue.setControlCallback(onValueControl);

inline function onValueControl(component, newValue)
{
    value = newValue;
}

//! btnPoly
const btnPoly = Content.addButton("Poly", 610, 10);
btnPoly.set("text", "Poly");
btnPoly.setControlCallback(onPolyControl);

inline function onPolyControl(component, newValue)
{
    polyMode = newValue;
}

//! tblResponse
const tblResponse = Content.addTable("ResponseTable", 10, 75);
tblResponse.set("text", "Response Table");
tblResponse.set("width", 430);
tblResponse.set("height", 100);

//! Functions

// processBlock runs at control rate, so coefficients use controlSampleRate.
inline function updateSmootherCoefficients()
{
    smootherXAttack = timeToCoefficient(attackMs);
    smootherXUp = timeToCoefficient(smoothUpMs);
    smootherXDown = timeToCoefficient(smoothDownMs);
}

inline function: number timeToCoefficient(timeMs)
{
    if (timeMs <= 0.0)
        return 0.0;

    local freq = 1000.0 / timeMs;
    return Math.exp(-2.0 * Math.PI * freq / controlSampleRate);
}
function prepareToPlay(sampleRate, samplesPerBlock)
{
    controlSampleRate = sampleRate / Engine.getControlRateDownsamplingFactor();
    updateSmootherCoefficients();
}

function processBlock(buffer)
{
    local numSamples = buffer.length;

    for (i = 0; i < numSamples; i++)
    {
        if (isAttacking)
        {
            currentValue = snapTarget + (currentValue - snapTarget) * smootherXAttack;

            // Close enough: hand off to the Smooth Up/Down stage.
            if (Math.abs(currentValue - snapTarget) < 0.05)
            {
                currentValue = snapTarget;
                isAttacking = false;
            }
        }
        else
        {
            local x = (currentValue < value) ? smootherXUp : smootherXDown;
            currentValue = value + (currentValue - value) * x;
        }

        local normalized = currentValue / 127.0;

        normalized = tblResponse.getTableValue(normalized);

        buffer[i] = normalized;
    }
}

function onNoteOn()
{
    if (bypassSnap)
        return;

    if (!polyMode && Synth.isLegatoInterval())
        return;

    local velocity = Message.getVelocity();

    if (velocity < value && smoothUpMs > 0)
    {
        snapTarget = velocity * 0.5;
        isAttacking = true;
    }
    else if (velocity > value && smoothDownMs > 0)
    {
        snapTarget = Math.min(127.0, value + velocity * 0.5);
        isAttacking = true;
    }
    
    if (attackMs == 0)
    	isAttacking = false;
}

function onNoteOff()
{
	
}
 function onController()
{
	
}
 function onControl(number, value)
{
	
}
 