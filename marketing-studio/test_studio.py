import unittest, tempfile, io, json, os, urllib.error
from pathlib import Path
from unittest.mock import patch
import webserver as server
import cloud_ai

class Studio(unittest.TestCase):
    def setUp(self):
        self.temp=tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.env=patch.dict(os.environ,{'RICEFLOW_CF_ACCOUNT':'a'*32,'RICEFLOW_CF_TOKEN':'test-secret'})
        self.env.start()
        self.addCleanup(self.env.stop)
        self.out=patch.object(server.studio,'OUT',Path(self.temp.name))
        self.out.start()
        self.addCleanup(self.out.stop)
        self.c=server.app.test_client()
        cloud_ai.attempts.clear()
        self.data=dict(brand='Beras Busur',title='Cerita',topic='Nasi',theme='1',ai='online',
                       gaya='Lucu',tujuan='Ajak komentar',audiens='Keluarga',text='private-old-copy')
    def post(self,op):
        return self.c.post('/work/'+op,base_url=server.URL,headers={'Origin':server.URL,'X-Studio':'1'},data=self.data)
    def test_online(self):
        seen=[]
        def fake(req,timeout):
            self.assertEqual(req.get_header('Authorization'),'Bearer test-secret')
            seen.append(req.data.decode())
            return io.BytesIO(b'{"choices":[{"message":{"content":"Naskah baru"}}]}')
        original=cloud_ai.generate
        with patch.object(cloud_ai,'generate',lambda fields:original(fields,transport=fake)):
            self.data['photo']=(io.BytesIO(b'private-image'),'sample.jpg')
            response=self.post('draft')
            self.assertEqual(response.json,{'text':'Naskah baru'})
        self.assertEqual(len(seen),1)
        self.assertIn('Lucu',seen[0])
        for secret in ['private-old-copy','private-image','test-secret']:self.assertNotIn(secret,seen[0])
        self.assertNotIn(b'test-secret',self.c.get('/info',base_url=server.URL).data)
    def test_quota(self):
        def quota(req,timeout):raise urllib.error.HTTPError(req.full_url,429,'busy',{},None)
        with self.assertRaisesRegex(RuntimeError,'429'):cloud_ai.generate({},transport=quota)
    def test_missing_token(self):
        os.environ.pop('RICEFLOW_CF_TOKEN')
        self.assertEqual(self.post('draft').status_code,400)
        self.data['ai']='no'
        self.assertIn('NASKAH',self.post('draft').json['text'])
        self.assertEqual(self.post('poster').status_code,200)
        self.assertEqual(self.post('calendar').status_code,200)
        self.assertEqual(len(self.c.get('/history',base_url=server.URL).json),2)
    def test_access(self):
        self.assertEqual(self.c.post('/work/draft',base_url=server.URL,data=self.data).status_code,403)
        self.assertEqual(self.c.get('/info',base_url='http://invalid.test').status_code,403)
        with patch.object(server,'LAN',True):
            self.assertEqual(self.c.get('/history',base_url=server.URL).status_code,401)
if __name__=='__main__':unittest.main()
