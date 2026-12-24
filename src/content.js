import {stops} from './land.js'
const guide=[
 'Follow the shore road east for the timber bridge, or turn north at the bend to leave the valley. Open the map to pick a rally or set your own route.',
 'Take the road between the blossom trees. Turn north at the junction for the long run to the downs.',
 'This lane marks the western end of the waterfront. Follow the short link south to West Head.',
 'Wind through the lanes toward West Head. You can cut across the grass, but the tyres will slide more on the verges.',
 'Follow the dirt trail east along the water. Stay left at the fork to find the crossing.',
 'Drive through all eight illuminated gates in order and return to the start line. The clock starts when you move.<p id="times"></p><button class="btn" data-run>Start a lap</button>',
 'Head south for the shallows. Lift off the throttle before you leave the water to keep a straight line.',
 'The road east runs over the open field and down to the lagoon.',
 'Follow the water to the timber bridge. Stop here at dusk to catch the last light.',
 'Head for the gorse and drive between the flowers. Press B while steering to slide across the field.',
 'A quiet green in the middle of the valley. For jumps, open the menu and pick a stunt.',
 'The ridge overlooks the old valley. Keep going east to join the road to Granite Gate.',
 'Follow the lane through the pines. The coast road brings you back to the lookout.',
 'The low road along the shore meets the amber markers of Copper Ridge.',
 'Take the narrow lanes through the blossom trees and out to the water.',
 'Turn here to begin the winding drive through the hills.',
 'The cliff road winds back toward the pines. The path along the water takes you west.',
 'Drive beneath the cherry trees to follow the stream down to the lagoon.',
 'Cross the planks slowly. The east road beyond the bridge runs up to the high ground.',
 'Follow the amber markers through 17 sectors of rocks, timber and tidal mud. Green stakes mark the firm shoulder. Recovery adds five seconds.<p id="ridgeTimes"></p><button class="btn" data-trail>Start Copper Ridge</button>'
]
export const stories=stops.map((s,i)=>[s.name,'<p>'+guide[i]+'</p>'])
