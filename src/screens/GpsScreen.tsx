import React, { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MapViewLeaflet from '../components/MapViewLeaflet';
import type { Koordinat, MapMarker } from '../components/MapViewLeaflet';

export default function GpsScreen({ onBack }: { onBack: () => void }): React.JSX.Element {
  const insets=useSafeAreaInsets();
  const [loading,setLoading]=useState(false);
  const [position,setPosition]=useState<Location.LocationObject|null>(null);
  const [address,setAddress]=useState('');
  const getLocation=async()=>{
    setLoading(true);
    try {
      const permission=await Location.requestForegroundPermissionsAsync();
      if(permission.status!=='granted'){Alert.alert('Izin lokasi ditolak','Aktifkan izin lokasi untuk menggunakan GPS.');return;}
      const loc=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});
      setPosition(loc);
      try { const result=await Location.reverseGeocodeAsync({latitude:loc.coords.latitude,longitude:loc.coords.longitude}); const a=result[0]; setAddress(a?[a.name,a.street,a.district,a.city].filter(Boolean).join(', '):'Alamat tidak ditemukan'); } catch { setAddress('Koordinat berhasil didapat, alamat tidak tersedia.'); }
    } catch(e:any){Alert.alert('GPS Error',e?.message||'Tidak dapat mengambil lokasi.');}
    finally{setLoading(false);}
  };
  const center:Koordinat=position?{lat:position.coords.latitude,lng:position.coords.longitude}:{lat:-7.9666,lng:112.6326};
  const markers:MapMarker[]=position?[{id:'me',lat:center.lat,lng:center.lng,emoji:'📍',title:'Lokasi saya',bg:'#EDE9FE',fg:'#5142B8'}]:[];
  return <View style={[s.page,{paddingTop:insets.top+8}]}><View style={s.header}><Pressable onPress={onBack}><Ionicons name="arrow-back" size={24} color="#fff"/></Pressable><Text style={s.title}>Lokasi GPS</Text><View style={{width:24}}/></View>
    <View style={s.map}><MapViewLeaflet center={center} zoom={position?16:12} markers={markers}/></View>
    <View style={s.panel}><Text style={s.heading}>Informasi lokasi perangkat</Text>{loading?<ActivityIndicator color="#5142B8" style={{margin:18}}/>:position?<><Text style={s.data}>Latitude: {position.coords.latitude.toFixed(6)}</Text><Text style={s.data}>Longitude: {position.coords.longitude.toFixed(6)}</Text><Text style={s.data}>Accuracy: ±{Math.round(position.coords.accuracy||0)} meter</Text><Text style={s.address}>{address}</Text></>:<Text style={s.help}>Tekan tombol di bawah untuk meminta izin dan membaca koordinat GPS.</Text>}
      <Pressable style={s.button} onPress={getLocation} disabled={loading}><Ionicons name="locate" size={20} color="#fff"/><Text style={s.buttonText}>{loading?'Mengambil lokasi...':'Ambil Lokasi Saya'}</Text></Pressable><Text style={s.note}>Optimasi baterai: aplikasi mengambil lokasi hanya saat tombol ditekan, menggunakan akurasi Balanced, dan tidak menjalankan listener lokasi di latar belakang.</Text>
    </View></View>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#F5F6FC'},header:{backgroundColor:'#5142B8',padding:17,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},title:{fontSize:18,fontWeight:'800',color:'#fff'},map:{flex:1,margin:14,borderRadius:16,overflow:'hidden',minHeight:240},panel:{backgroundColor:'#fff',padding:18,borderTopLeftRadius:22,borderTopRightRadius:22},heading:{fontSize:16,fontWeight:'800',color:'#25234A',marginBottom:10},data:{fontSize:13,color:'#39394C',marginBottom:5},address:{fontSize:12,color:'#5142B8',marginTop:5},help:{fontSize:13,color:'#777',marginVertical:10},button:{backgroundColor:'#5142B8',padding:14,borderRadius:12,alignItems:'center',justifyContent:'center',flexDirection:'row',gap:9,marginTop:12},buttonText:{color:'#fff',fontWeight:'800'},note:{fontSize:11,color:'#777',marginTop:12,lineHeight:16}});
