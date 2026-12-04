// Loads suggested accounts for the signed-in user and displays profile links.
// Keeping this panel separate lets post-list pages place it beside or below posts.
import React, { useEffect, useState } from "react";
import axios from 'axios';
import "./recommendations.css";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
function Recommendation(props){
    const navigate = useNavigate()
    return(
        <div className="recommendation">
            <button type="button" className="user" onClick={()=>navigate(`/profile/${props.username}`)}>
                <img src={props.img} alt=""/>
                <p >{props.username}</p>
            </button>
            
        </div>
    )
}
export default function Recommendations(props){
    const [rec, setRec] = useState(null);
    const [errorMessage, setErrorMessage] = useState("");
    const user = useSelector((state)=>state.user);
    const token = useSelector((state)=>state.token);
    const getRec = async()=>{
        try{
            const response = await axios.get(`${process.env.REACT_APP_SERVER}/users/${user.id}/recommendations`, {
                headers: { Authorization: `GATHR ${token}` }
            });
            setRec(response.data);
        } catch {
            setErrorMessage("Unable to load recommendations.");
        }
    }
    useEffect(()=>{
        getRec();
    },[])
    if (errorMessage){
        return <p role="alert">{errorMessage}</p>;
    }
    if (rec && rec.length>0){
        return(
            <div className={"recommendation_sec "+props.class}>
                <div className="recommendationsHeader">
                    <p>Recommended for you</p>
                </div>
                <div className="recommendations">
                    {rec.map((recUser)=>(<Recommendation key={recUser._id} img={recUser.profilePhoto} username={recUser.username}/>))}
                </div>
            </div>
        )
    } else{
        return
    }
}