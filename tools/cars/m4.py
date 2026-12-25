# "BMW M4 G82 Coupe ( Free + High-Detail )" by Sloftm_Carz, with its own cabin and plain numbered materials.
credit='BMW M4 G82 Coupe ( Free + High-Detail ) by Sloftm_Carz (SLBofficial), CC BY 4.0'
textured={'wheel.tyre'};coloured={'matte'}
front='-y';real=(2.857,.3385,0,0);hollow=True;floor=True;owndisc=True
dark=('matte',(.012,.012,.013));soft=('matte',(.022,.022,.024));trim=('matte',(.036,.036,.039));under=('matte',(.013,.013,.014));alloy=('matte',(.20,.205,.21));screen=('matte',(.006,.010,.018));blue=('matte',(.004,.07,.42))
rest=lambda x,y,z:True
wheel=lambda x,y,z:((abs(x)-1.43)**2+(y-.34)**2<.345**2)&(abs(z)>.55)
hub=lambda v,x:(v[:,0]-x)**2+(v[:,1]-2.16)**2<1.95**2 # in the model's own units
rimtest=lambda v:(abs(v[:,2])>4)&(hub(v,10.14)|hub(v,-8.74))
nose=lambda x,y,z:(x>1.5)&(y>.5)
most={'gloss':130000,'lens':30000,'chrome':50000,'taillens':16000,'satin':50000};inside=130000
table={
 'Material.001':'paint','Material.002':[(wheel,'wheel.rim'),(rest,'gloss')],'Material.025':'wheel.rim','Material.004':'gloss','Material.016':'lens',
 'Material.003':[(lambda x,y,z:(x<-1.9)&(y<.42),'chrome'),(nose,'satin'),(rest,'gloss')],
 'Material.013':[(wheel,'wheel.bright'),(nose,'chrome'),(lambda x,y,z:(x<-1.9)&(y<.42),'chrome'),(lambda x,y,z:abs(x)>1.7,'satin'),(rest,trim)],
 'Material.008':soft,'Material.007':dark,'Material.010':dark,'Material.006':trim,'Material.030':trim,'Material.031':screen,
 'Material.021':'chrome','Material.023':'taillens','Material.020':[(lambda x,y,z:y<.62,('matte',(.45,.010,.006))),(rest,'red')],'Material.022':'red','Material.018':'taillens',
 'Material.024':'wheel.tyre','Material.026':'wheel.disc','Material.028':'wheel.caliper','Material.029':[(wheel,'wheel.dark'),(rest,dark)],'Material.027':[(wheel,'wheel.dark'),(rest,dark)],
 'Material.005':dark,'Material':[(lambda x,y,z:x>1.6,'lens'),(rest,'glass')],'Material.011':[(lambda x,y,z:nose(x,y,z)&(abs(z)>.35),'lamp'),(rest,'chrome')],'Material.012':dark,'Material.015':blue,'Material.017':'carbon',
 'model_19__0':[(lambda x,y,z:abs(z)>.35,'lamp'),(rest,'chrome')],'Material.009':[(wheel,'wheel.bright'),(rest,alloy)],'Material.019':'plate','Material.014':[(wheel,'wheel.dark'),(rest,blue)],
}
