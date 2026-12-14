import {CatmullRomCurve3,Vector3} from 'three'
// Evenly spaced points along a road polyline, for tests and prop placement.
export const Curve=(points,n)=>new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z))).getSpacedPoints(n)
