const link=(text,url)=>'<a href="'+url+'" target="_blank" rel="noopener noreferrer">'+text+' →</a>'
const gh='https://github.com/Kabir192003'
const socials=link('LinkedIn','https://www.linkedin.com/in/kabirsharma192003/')+link('GitHub',gh)+link('YouTube','https://www.youtube.com/@kabiroscope')
const section=(title,body,more='')=>'<article><h2>'+title+'</h2><p>'+body+'</p>'+more+'</article>'
export const stories=[
 ['Hi, I’m Kabir.',`<p>I’m a product design engineer in Dublin. I grew up in Hyderabad, studied computer science and moved to Ireland for my MSc in Interactive Digital Media at Trinity College Dublin.</p>
 <p>I like figuring out how things work, whether it’s a mechanical watch, a car or the interface someone is trying to use for the first time.</p>
 <p>These days I’m building tools for the art world at Cimelium. On weekends, you’ll usually find a camera in my hands.</p>
 <div class="links">${socials}</div>
 <div class="switches"><button data-read="1">See my projects</button><button data-read="4">Contact me</button></div>`],
 ['Selected projects',
 '<div class="switches"><button data-go="14">Visit Settld</button><button data-go="15">Visit StyleBook AI</button><button data-go="16">Visit WorkHive</button></div>'+
 section('Settld','When I moved to Dublin, a rent figure told me very little about what a neighbourhood would actually cost me. I built a tool that compares rent, morning commutes and nearby jobs for students across nine colleges.',link('Try Settld','https://which-dublin.vercel.app/')+link('See the code',gh+'/WhichDublin'))+
 section('StyleBook AI','I led a team of four at Trinity to turn a short brand brief into an editable design system. Designers can refine the colours, typography and components, then export to Figma or code.',link('Open StyleBook AI','https://style-book-ai.vercel.app/')+link('See the code',gh+'/StyleBookAI'))+
 section('WorkHive','What if a former teammate could vouch for a specific skill on your application? I designed and built 18 screens around that idea, using React, IBM Carbon and Supabase.',link('Explore WorkHive','https://kabir192003.github.io/WorkHive/'))],
 ['Experience',
 section('Cimelium · ADAPT Centre','Product Design Engineer, Trinity College Dublin. I designed the visual identity and landing page, then built a shared component library for the product. My engineering work also includes a tool for finding duplicate client records.',link('Visit Cimelium','https://cimelium.com/'))+
 section('Napkin','As a product and design consultant, I work with the founders on an AI platform for advertising agencies. I help decide what to build and design the workflows teams use to create and review campaigns.')+
 section('AnamVR','I ran usability sessions to find where people got stuck in VR onboarding. The founders took my recommendations into their next product roadmap.')+
 section('DreamWeavers','I mapped how pet owners book appointments, manage care and handle payments, then worked with developers on more than 30 screens for PawFect.')],
 ['Kabiroscope',`<p>Before I had a design portfolio, I had a camera and a lot of questions about cars.</p><p>I shoot and edit my own videos about vehicle technology and electric mobility. The channel has passed one million views and took me to the India launch of the Mercedes-Benz EQS.</p>
 <div class="links">${link('Watch Kabiroscope','https://www.youtube.com/@kabiroscope')}</div><button class="btn" data-go="5">Visit the circuit</button>`],
 ['Get in touch',`<p>I’m based in Dublin. If you have a design or engineering role in mind, or a project you’d like to build together, I’d love to hear from you.</p>
 <a href="mailto:kabiroscope@gmail.com" class="btn">kabiroscope@gmail.com</a>
 <button id="copyMail" class="plain">Copy email</button><div class="links">${socials}</div>`],
 ['West Head Circuit','<p>Head right along the straight. Pass through the eight lit gates in order, then cross the start line again to finish. The timer starts when you move.</p><p>Use the brake on tight corners. Save your boost for the straights.</p><div id="times"></div><button data-run class="btn">Start a timed lap</button>'],
 ['Saltwater Cove','<p>Head straight down the sand into the lagoon. The water slows the car as it reaches the wheel arches. You can reverse out while the tyres still have grip.</p><p>Drive between the buoys and keep going to reach the far bank. The water stays below the doors.</p>'],
 ['Immersive media and user perception',`<p>My MSc paper, <i>Immersive Media and User Perception: The Psychology of Interaction</i>, was part of the IBM mentorship programme at Trinity College Dublin.</p>
 ${section('What changes when you can move?','I asked 22 people to try a passive 360° video and an interactive VR experience on Meta Quest. After each one, they rated their experience on a seven-point scale.')}
 ${section('What I learned','The average overall experience score rose from 3.79 to 4.69 in the interactive session. People also reported more mental effort. Both the content and duration differed between sessions, so the scores alone can’t isolate the effect of interaction.')}<button class="plain" data-read="4">Ask about the study</button>`],
 ['Behind the lens',`<p>Cars got me into filming. Travelling gave me a reason to slow down and pay attention to the places in between.</p><div class="links">${link('View my photography','https://kabiroscope.site/#/photography')}</div><p>You can also take a photo here. Drag to frame the scene, zoom with the scroll wheel or pinch, then press P.</p><button class="btn" data-shot>Save a scene photo</button>`],
 ['Gorse Valley','<p>Turn into the long grass beside the trail. The blades flatten under the tyres, then slowly spring back. Try drawing your initials before they disappear.</p>'],
 ['The practice yard','<p>Line up with the timber jump, accelerate through the crates and boost up the ramp. The cones and crates can all move.</p><button class="plain" data-restore>Restack the obstacles</button>'],
 ['Heather Pass','<p>Follow the winding road up through the heather. Park by the viewing deck and drag the camera around for a view across the water.</p>'],
 ['Pine Hollow','<p>Pull up by the fire and take a breather. Switch to moonlight in the controls to see the camp after dark.</p>'],
 ['Copper Strand','<p>The rock arches sit just off the southern shore. Drive south through the middle arch to reach Copper Ridge, or follow the road west to the circuit.</p><button class="btn" data-read="19">Off-road trail</button>'],
 ['Settld',`<p>Moving from Hyderabad to Dublin, I had to work out whether a cheaper room was worth the extra commute. Settld puts both numbers in the same place.</p>
 ${section('From the front door to campus','Compare 110 neighbourhoods across nine colleges. Check rent, the door-to-door journey and nearby supermarkets before you shortlist a place.',link('Try Settld','https://which-dublin.vercel.app/')+link('Source code',gh+'/WhichDublin'))}
 <button class="plain" data-read="1">All projects</button>`],
 ['StyleBook AI',`<p>I led a team of four at Trinity to build an editable design system generator. A short brief gives you a starting palette, type scale, spacing and component styles.</p>
 ${section('Try a change','Change a colour role or type size and see what happens across the components. Export the decisions as Figma variables, CSS or JSON.',link('Try StyleBook AI','https://style-book-ai.vercel.app/')+link('Source code',gh+'/StyleBookAI'))}
 <button class="plain" data-read="1">All projects</button>`],
 ['WorkHive',`<p>What would it look like if a colleague could vouch for a particular skill on your job application?</p>
 ${section('Designing for trust','I used IBM Carbon to keep the controls and interaction patterns consistent across 18 screens. I built the interface in React with Supabase behind it.',link('Explore WorkHive','https://kabir192003.github.io/WorkHive/'))}
 <button class="plain" data-read="1">All projects</button>`],
 ['Cherry grove','<p>Follow the petals along the path to the lagoon. Try a quick turn under the blossoms, or park by the picnic blanket and drag to frame a photo.</p><button class="btn" data-shot>Save a scene photo</button>'],
 ['Timber bridge','<p>Cross to the east bank for the hill road to the Colour studio, or turn back towards the wildflowers and the lagoon.</p><div class="switches"><button data-go="15">Colour studio</button><button data-go="6">Lagoon</button></div>'],
 ['Copper Ridge',`<p>Follow the amber flags for 803 metres through the southern highlands. Climb the rock steps, cross two tidal fords and pick your line through the bogs.</p>
 <button class="btn" data-trail>Start the 17-sector run</button>
 <button class="plain" data-go="19">Explore without a timer</button>
 <p id="ridgeTimes"></p>
 <article><h2>Read the terrain</h2><p>Keep a steady throttle on stone and cross fallen trunks diagonally. Follow the green stakes along the firmer edge at Silt Beds and Tidal Flats. Carry speed past the dark pools. If the wheels start digging in, steer towards the edge before you sink. Once stuck, reset to the previous gate. Each recovery adds five seconds to a timed run.</p></article>`]
]
