import {stops} from './land.js'
const guide=[
 'Follow the harbour signs east for the timber bridge, or turn north at the bend to leave the valley. Open the map to pick a rally or set your own route.',
 'Take the road past the workshops. Turn north just beyond the last building for the long run to the downs.',
 'The old station marks the western end of the waterfront. Follow the short link south to West Head.',
 'Wind through the lanes toward the circuit. You can cut across the grass, but the tyres will slide more on the verges.',
 'Follow the dirt trail east along the water. Stay left at the fork to find the crossing.',
 'Drive through all eight illuminated gates in order and return to the start line. The clock starts when you move.<p id="times"></p><button class="btn" data-run>Start a lap</button>',
 'Head south for the shallows. Lift off the throttle before you leave the water to keep a straight line.',
 'The road east runs past the dome and down to the boathouse.',
 'Follow the water to the timber bridge. Stop here at dusk to catch the last light.',
 'Head for the gorse and drive between the flowers. Press B while steering to slide across the field.',
 'Line up with the ramp and accelerate. Press Space at the lip to jump, then straighten the wheels for landing.',
 'The ridge overlooks the old valley. Keep going east to join the road to Granite Gate.',
 'Follow the lane through the pines to the camp. The coast road brings you back to the lookout.',
 'The low road along the shore meets the amber markers of Copper Ridge.',
 'Take the narrow streets from the model village through the orchard and out to the water.',
 'Turn at the colour workshop to begin the winding drive through the hills.',
 'The cliff road winds back toward the pines. The path along the water takes you west.',
 'Drive beneath the cherry trees to follow the stream down to the lagoon.',
 'Cross the planks slowly. The east road beyond the bridge runs up to the high ground.',
 'Follow the amber markers through 17 sectors of rocks, timber and tidal mud. Green stakes mark the firm shoulder. Recovery adds five seconds.<p id="ridgeTimes"></p><button class="btn" data-trail>Start Copper Ridge</button>'
]
export const stories=stops.map((s,i)=>[s.name,'<p>'+guide[i]+'</p>'])
