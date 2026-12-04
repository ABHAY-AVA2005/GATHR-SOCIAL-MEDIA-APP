// Defines the pages users can visit and checks the login token, a signed proof of identity.
// Clearing a rejected token prevents an expired login from opening private pages.
import './App.css';
import {BrowserRouter as Router, Navigate, Routes, Route} from 'react-router-dom';
import { useSelector, useDispatch } from 'react-redux';
import { lazy, Suspense, useEffect } from 'react';
import axios from 'axios';
import { setLogin } from './Redux/reducer';

const LoginPage = lazy(() => import('./pages/loginPage/loginPage'));
const RegisterPage = lazy(() => import('./pages/registerPage/registerPage'));
const HomePage = lazy(() => import('./pages/HomePage/homepage'));
const ProfilePage = lazy(() => import('./pages/profilePage/profilePage'));
const NewPost = lazy(() => import('./components/uploadPost/uploadPost'));
const FollowersPage = lazy(() => import('./pages/followersPage/followersPage'));
const PostPage = lazy(() => import('./pages/postPage/postPage'));
const EditProfilePage = lazy(() => import('./pages/editProfilePage/editProfilePage'));
const ModerationPage = lazy(() => import('./pages/moderationPage/moderationPage'));
const MessagesPage = lazy(() => import('./pages/messagesPage/messagesPage'));
const NotificationsPage = lazy(() => import('./pages/notificationsPage/notificationsPage'));
const GatheringPlannerPage = lazy(() => import('./pages/gatheringPlannerPage/gatheringPlannerPage'));
function App() {
  const dispatch = useDispatch();
  const mode = useSelector((state)=>state.mode);
  const isAuth = Boolean(useSelector((state) => state.token));
  const token = useSelector((state)=>state.token);
  const user = useSelector((state)=>state.user);
  useEffect(()=>{
    if (!token) {
      return;
    }
    const autoLogout = async()=>{
      try{
        const response = await axios.get(`${process.env.REACT_APP_SERVER}/`,{headers: { Authorization: `GATHR ${token}` }});
        if (response.data === "Please Login"){
          dispatch(setLogin({
            user:null,
            token:null
          }))
        } else if (user && typeof response.data?.isModerator === "boolean" &&
          user.isModerator !== response.data.isModerator) {
          dispatch(setLogin({
            user: { ...user, isModerator: response.data.isModerator },
            token,
          }));
        }
      } catch(err){
        if (err.response && [401, 403].includes(err.response.status)) {
          // Clears the saved token only when the server rejects the proof of identity.
          // A network failure may be temporary, so it should not sign the user out.
          dispatch(setLogin({
            user:null,
            token:null
          }));
        } else {
          console.error("Unable to validate the current session:", err.message);
        }
      }
    }
    autoLogout();
  },[dispatch,token,user]);
  return (
    <div className={`App ${mode}`}>
      <Router>
        <Suspense fallback={<div className="routeLoading" role="status">Loading page...</div>}>
          <Routes>
            <Route path="/" element={!isAuth ? <LoginPage/> : <Navigate to="/home"/>}/>
            <Route path="/signup" element={<RegisterPage/>}/>
            <Route path="/home" element={isAuth ? <HomePage /> : <Navigate to="/"/>}/>
            <Route path="/profile/:username" element={<ProfilePage/>}/>
            <Route path="/newpost" element={isAuth ? <NewPost/> : <Navigate to="/"/>}/>
            <Route path="profile/:username/followers" element={isAuth ? <FollowersPage type="followers"/> : <Navigate to="/"/>}/>
            <Route path="profile/:username/following" element={isAuth ? <FollowersPage type="followings"/> : <Navigate to="/"/>}/>
            <Route path="/posts/:postId" element={<PostPage/>}/>
            <Route path="/accounts/edit" element={isAuth ? <EditProfilePage/> : <Navigate to="/"/>}/>
            <Route path="/acoounts/edit" element={isAuth ? <EditProfilePage/> : <Navigate to="/"/>}/>
            <Route path="/moderation" element={isAuth && user?.isModerator ? <ModerationPage/> : <Navigate to={isAuth ? "/home" : "/"}/>}/>
            <Route path="/messages" element={isAuth ? <MessagesPage/> : <Navigate to="/"/>}/>
            <Route path="/messages/:userId" element={isAuth ? <MessagesPage/> : <Navigate to="/"/>}/>
            <Route path="/notifications" element={isAuth ? <NotificationsPage/> : <Navigate to="/"/>}/>
            <Route path="/gather" element={isAuth ? <GatheringPlannerPage/> : <Navigate to="/"/>}/>
          </Routes>
        </Suspense>
      </Router>
    </div>
  );
}

export default App;
