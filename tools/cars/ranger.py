# "Ford Ranger Next-Gen 2023 Sport" by Asadawut.Kaewma.
credit='Ford Ranger Next-Gen 2023 Sport by Asadawut.Kaewma, CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(3.27,.3944,1.85,1.82);axle='rear'
rimtest=lambda p:abs(p[:,2])>.55 # not the spare under the bed
plastic=('matte',(.014,.0145,.015));wheel=lambda x,y,z:(abs(abs(x)-1.635)<.3)&(y<.72)&(abs(z)>.55)
table={
 'carpaint':'paint','windows_glass':'glass','clearglass':'lens','redglass':'taillens','material':'red','Material__29':('matte',(.004,.02,.17)),
 'black':[(lambda x,y,z:y>1.25,'gloss'),(lambda x,y,z:True,plastic)],'black_gloss':'gloss','Material__27':'gloss','Material__31':'satin','Material__32':plastic,
 'mirror':'chrome','interior':('matte',(.03,.03,.031)),'chrome':[(wheel,'wheel.bright'),(lambda x,y,z:True,'chrome')],
 'Material__34':'wheel.rim','black_rim':'wheel.dark','disc':'wheel.disc','tyre':'wheel.tyre',
}
