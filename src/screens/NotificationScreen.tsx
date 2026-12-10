import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import type { NotificationResponse } from 'expo-notifications';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { registerForPushNotifications, sendLocalDemoNotification } from '../services/notificationService';
import { useAuth } from '../context/auth-context';

export default function NotificationScreen({ onBack, onNavigate }: { onBack:()=>void; onNavigate:(screen:'riwayat'|'home')=>void }): React.JSX.Element {
  const insets=useSafeAreaInsets(); const { user }=useAuth();
  const [token,setToken]=useState(''); const [busy,setBusy]=useState(false); const [lastResponse,setLastResponse]=useState('Belum ada notifikasi yang ditekan.');
  useEffect(()=>{
    const sub=Notifications.addNotificationResponseReceivedListener((response: NotificationResponse)=>{
      const data=response.notification.request.content.data as {screen?:string};
      setLastResponse(`Notifikasi dibuka: ${response.notification.request.content.title||'LaporCepat'}`);
      if(data?.screen==='riwayat') onNavigate('riwayat'); else onNavigate('home');
    });
    return ()=>sub.remove();
  },[onNavigate]);
  const register=async()=>{setBusy(true);try{const t=await registerForPushNotifications();if(!t)throw new Error('Push token memerlukan perangkat fisik.');setToken(t);Alert.alert('Registrasi berhasil','Expo Push Token berhasil dibuat. Kirim token ini ke backend untuk disimpan.');}catch(e:any){Alert.alert('Registrasi gagal',e?.message||'Tidak dapat mendaftarkan perangkat.');}finally{setBusy(false);}};
  const demo=async()=>{try{await sendLocalDemoNotification();Alert.alert('Berhasil','Notifikasi lokal dijadwalkan.');}catch(e:any){Alert.alert('Gagal',e?.message||'Tidak dapat membuat notifikasi.');}};
  return <View style={[s.page,{paddingTop:insets.top+8}]}><View style={s.header}><Pressable onPress={onBack}><Ionicons name="arrow-back" size={24} color="#fff"/></Pressable><Text style={s.title}>Push Notification</Text><View style={{width:24}}/></View>
    <ScrollView contentContainerStyle={s.body}><View style={s.icon}><Ionicons name="notifications" size={34} color="#5142B8"/></View><Text style={s.heading}>Registrasi perangkat</Text><Text style={s.desc}>Minta izin notifikasi dan buat Expo Push Token untuk perangkat pengguna {user?.nama||''}.</Text>
      <Pressable style={s.button} onPress={register} disabled={busy}>{busy?<ActivityIndicator color="#fff"/>:<Ionicons name="phone-portrait-outline" size={19} color="#fff"/>}<Text style={s.buttonText}>Minta Izin & Ambil Push Token</Text></Pressable>
      {token? <View style={s.tokenBox}><Text style={s.label}>EXPO PUSH TOKEN</Text><Text selectable style={s.token}>{token}</Text></View>:null}
      <Text style={s.heading}>Uji notifikasi</Text><Pressable style={[s.button,s.secondary]} onPress={demo}><Ionicons name="paper-plane-outline" size={19} color="#5142B8"/><Text style={[s.buttonText,{color:'#5142B8'}]}>Kirim Notifikasi Lokal Demo</Text></Pressable>
      <View style={s.info}><Text style={s.label}>RESPONS NOTIFIKASI</Text><Text style={s.desc}>{lastResponse}</Text></View>
      <Text style={s.note}>Pengiriman push dari server memerlukan endpoint backend yang mengirim {`{ to: token, title, body, data }`} ke Expo Push API. Token di layar ini belum otomatis disimpan ke backend.</Text>
    </ScrollView></View>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#F5F6FC'},header:{backgroundColor:'#5142B8',padding:17,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},title:{fontSize:18,fontWeight:'800',color:'#fff'},body:{padding:20},icon:{width:72,height:72,borderRadius:22,backgroundColor:'#EDE9FE',alignItems:'center',justifyContent:'center',alignSelf:'center',marginBottom:16},heading:{fontSize:17,fontWeight:'800',color:'#282644',marginTop:14,marginBottom:8},desc:{fontSize:13,color:'#686879',lineHeight:19},button:{marginTop:14,backgroundColor:'#5142B8',padding:15,borderRadius:13,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:9},buttonText:{color:'#fff',fontWeight:'800'},secondary:{backgroundColor:'#fff',borderWidth:1,borderColor:'#DAD5F5'},tokenBox:{backgroundColor:'#fff',padding:14,borderRadius:12,marginTop:12},token:{fontSize:11,color:'#333',marginTop:8},label:{fontSize:10,fontWeight:'900',letterSpacing:1,color:'#777'},info:{backgroundColor:'#fff',padding:14,borderRadius:12,marginTop:18},note:{fontSize:11,color:'#777',lineHeight:17,marginTop:18}});
