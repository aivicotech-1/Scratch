"""PictoBlox-style inference interfaces backed by browser models."""
class _Vision:
    kind = 'faces'
    def __init__(self):
        self.results=[]
        self._boxes=True
        self._threshold=.5
    def video(self, video_state='on', transparency=0):
        return _sprite_sync('vision_video',video_state,float(transparency))
    def enablebox(self): self._boxes=True
    def disablebox(self):
        self._boxes=False
        _sprite_sync('vision_clear')
    def setthreshold(self, threshold=.5):
        threshold=float(threshold)
        if not 0 <= threshold <= 1: raise ValueError('Threshold must be between 0 and 1.')
        self._threshold=threshold
    def analysecamera(self):
        self.results=_sprite_sync('vision_detect',self.kind,'camera',self._threshold,self._boxes)
        return self.results
    def analysestage(self):
        self.results=_sprite_sync('vision_detect',self.kind,'stage',self._threshold,self._boxes)
        return self.results
    def count(self): return len(self.results)
    def _item(self, number):
        if not 1 <= int(number) <= len(self.results): raise ValueError('No detection with that number. Check count() first.')
        return self.results[int(number)-1]
    def x(self, object=1): return (self._item(object)['boundingBox']['xCenter']-.5)*480
    def y(self, object=1): return (.5-self._item(object)['boundingBox']['yCenter'])*360
    def width(self, object=1): return self._item(object)['boundingBox']['width']*480
    def height(self, object=1): return self._item(object)['boundingBox']['height']*360
    def confidence(self, object=1): return self._item(object).get('confidence',0)

if 'face' in _studio_extension_ids:
    class FaceDetection(_Vision):
        def expression(self, face=1): return self._item(face)['expression']
        def landmark(self, name='nose', face=1):
            aliases={'left eye':'leftEye','right eye':'rightEye','left eyebrow':'leftEyebrow','right eyebrow':'rightEyebrow'}
            point=self._item(face)['landmarks'][aliases.get(name,name)]
            return {'x':(point['x']-.5)*480,'y':(.5-point['y'])*360}
    _studio_scope['FaceDetection']=FaceDetection
    _studio_module('face_detection',{'FaceDetection':FaceDetection})

if 'objects' in _studio_extension_ids:
    class ObjectDetection(_Vision):
        kind='objects'
        def classname(self, object=1): return self._item(object)['label']
        def detectedcount(self, name): return sum(r['label']==name for r in self.results)
    _studio_scope['ObjectDetection']=ObjectDetection
    _studio_module('object_detection',{'ObjectDetection':ObjectDetection})

if 'body' in _studio_extension_ids:
    class Posenet(_Vision):
        kind='pose'
        def __init__(self):
            super().__init__()
            self.hands=[]
        def _point(self, landmark_number, pose_number):
            if not 1 <= int(landmark_number) <= 17: raise ValueError('Pose landmarks range from 1 to 17.')
            return self._item(pose_number)['landmarks'][int(landmark_number)-1]
        def x(self, landmark_number=1, pose_number=1): return (self._point(landmark_number,pose_number)['x']-.5)*480
        def y(self, landmark_number=1, pose_number=1): return (.5-self._point(landmark_number,pose_number)['y'])*360
        def isdetected(self, landmark_number=1, pose_number=1):
            if not 1 <= int(pose_number) <= len(self.results): return False
            return self._point(landmark_number,pose_number).get('visibility',1)>=self._threshold
        def analysehand(self):
            self.hands=_sprite_sync('vision_detect','hands','camera',self._threshold,self._boxes)
            return self.hands
        def ishanddetected(self): return bool(self.hands)
        def gethandposition(self, parameter=1, landmark_number=4):
            if not self.hands: raise ValueError('No hand detected.')
            if not 0 <= int(landmark_number) <= 20: raise ValueError('Hand landmarks range from 0 to 20.')
            p=self.hands[0]['landmarks'][int(landmark_number)]
            if parameter in (1,'x'): return (p['x']-.5)*480
            if parameter in (2,'y'): return (.5-p['y'])*360
            if parameter in (3,'z'): return p['z']
            raise ValueError('Use x, y or z (1, 2 or 3).')
        def handx(self): return self.gethandposition(1,0)
        def handy(self): return self.gethandposition(2,0)
    _studio_scope['Posenet']=Posenet
    _studio_module('human_body',{'Posenet':Posenet})
