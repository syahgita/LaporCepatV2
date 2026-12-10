import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Todo = { userId: number; id: number; title: string; completed: boolean };
const API = 'https://jsonplaceholder.typicode.com/todos';

export default function TodoScreen({ onBack }: { onBack: () => void }): React.JSX.Element {
  const insets = useSafeAreaInsets();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [title, setTitle] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const loadTodos = useCallback(async () => {
    setLoading(true); setError('');
    try {
      const response = await fetch(`${API}?_limit=10`);
      if (!response.ok) throw new Error(`Server merespons ${response.status}`);
      setTodos(await response.json());
    } catch (e: any) { setError(e?.message || 'Gagal mengambil data. Periksa koneksi internet.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void loadTodos(); }, [loadTodos]);

  const addTodo = async () => {
    if (!title.trim()) { Alert.alert('Validasi', 'Tulis tugas terlebih dahulu.'); return; }
    setSaving(true);
    try {
      const response = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: title.trim(), completed: false, userId: 1 }) });
      if (!response.ok) throw new Error(`Gagal menambah tugas (${response.status})`);
      const created: Todo = await response.json();
      setTodos((old) => [{ ...created, id: created.id || Date.now() }, ...old]); setTitle('');
      Alert.alert('Berhasil', 'Todo ditambahkan. JSONPlaceholder hanya menyimulasikan penyimpanan.');
    } catch (e: any) { Alert.alert('Error', e?.message || 'Tidak dapat menambahkan tugas.'); }
    finally { setSaving(false); }
  };

  const toggleTodo = async (item: Todo) => {
    try {
      const response = await fetch(`${API}/${item.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ completed: !item.completed }) });
      if (!response.ok) throw new Error(`Gagal memperbarui tugas (${response.status})`);
      setTodos((old) => old.map((t) => t.id === item.id ? { ...t, completed: !t.completed } : t));
    } catch (e: any) { Alert.alert('Error', e?.message || 'Status tugas gagal diubah.'); }
  };

  return <View style={[s.page, { paddingTop: insets.top + 10 }]}>
    <View style={s.header}><Pressable onPress={onBack}><Ionicons name="arrow-back" size={24} color="#fff" /></Pressable><Text style={s.headerTitle}>Todo List Async</Text><Pressable onPress={loadTodos}><Ionicons name="refresh" size={23} color="#fff" /></Pressable></View>
    <View style={s.form}><Text style={s.heading}>Tambah tugas</Text><View style={s.formRow}><TextInput value={title} onChangeText={setTitle} placeholder="Contoh: Periksa laporan jalan" style={s.input} onSubmitEditing={addTodo} returnKeyType="done"/><Pressable onPress={addTodo} disabled={saving} style={s.add}>{saving ? <ActivityIndicator color="#fff"/> : <Ionicons name="add" size={24} color="#fff"/>}</Pressable></View></View>
    <View style={s.listHead}><Text style={s.heading}>Daftar tugas</Text><Text style={s.muted}>{todos.filter(t=>t.completed).length}/{todos.length} selesai</Text></View>
    {loading ? <ActivityIndicator size="large" color="#6252C7" style={{ marginTop: 40 }}/> : error ? <View style={s.empty}><Text style={s.error}>{error}</Text><Pressable style={s.retry} onPress={loadTodos}><Text style={s.retryText}>Coba lagi</Text></Pressable></View> : <FlatList data={todos} keyExtractor={(item)=>String(item.id)} contentContainerStyle={{ padding: 16, paddingBottom: 30 }} renderItem={({item})=><Pressable onPress={()=>toggleTodo(item)} style={s.todo}><Ionicons name={item.completed?'checkbox':'square-outline'} size={23} color={item.completed?'#16A34A':'#6252C7'}/><Text style={[s.todoText,item.completed&&s.done]}>{item.title}</Text><Text style={s.id}>#{item.id}</Text></Pressable>}/>}
    <Text style={s.note}>Catatan: POST dan PATCH pada JSONPlaceholder bersifat simulasi, tidak tersimpan permanen.</Text>
  </View>;
}
const s=StyleSheet.create({page:{flex:1,backgroundColor:'#F5F6FC'},header:{backgroundColor:'#5142B8',padding:18,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},headerTitle:{fontSize:18,fontWeight:'800',color:'#fff'},form:{backgroundColor:'#fff',margin:16,padding:16,borderRadius:16},heading:{fontSize:16,fontWeight:'800',color:'#25234A'},formRow:{flexDirection:'row',gap:8,marginTop:10},input:{flex:1,borderWidth:1,borderColor:'#DADCEC',borderRadius:10,paddingHorizontal:12,minHeight:48,backgroundColor:'#fff'},add:{width:50,borderRadius:10,backgroundColor:'#5142B8',alignItems:'center',justifyContent:'center'},listHead:{paddingHorizontal:18,flexDirection:'row',justifyContent:'space-between',alignItems:'center'},muted:{color:'#77788A'},todo:{backgroundColor:'#fff',padding:14,borderRadius:12,marginBottom:9,flexDirection:'row',alignItems:'center',gap:11},todoText:{flex:1,color:'#28283A',fontSize:14},done:{textDecorationLine:'line-through',color:'#999'},id:{fontSize:11,color:'#999'},empty:{alignItems:'center',padding:25},error:{color:'#B91C1C',textAlign:'center'},retry:{marginTop:12,backgroundColor:'#5142B8',padding:12,borderRadius:9},retryText:{color:'#fff',fontWeight:'700'},note:{paddingHorizontal:18,paddingBottom:12,fontSize:11,color:'#777',textAlign:'center'}});
