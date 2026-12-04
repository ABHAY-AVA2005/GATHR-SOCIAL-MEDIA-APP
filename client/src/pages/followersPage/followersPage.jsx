// Loads the selected account's followers or the accounts it follows.
// The server checks private-list access so the browser cannot grant itself permission.
import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import PeopleList from "../../components/peopleList/peopleList";
import { useSelector } from "react-redux";
import axios from "axios";
import NavBar from "../../components/navBar/navBar";
import './followersPage.css'
export default function FollowersPage(props){
    const [people, setPeople]=useState(null);
    const [errorMessage, setErrorMessage] = useState("");
    const {username} = useParams(); 
    const user = useSelector((state)=>state.user);
    const token = useSelector((state)=>state.token);
    const navigate = useNavigate();
    const getFollowers = async()=>{
        if (user && user.id && token){
            try{
                const response =await axios.get(`${process.env.REACT_APP_SERVER}/users/${username}/${props.type}?id=${user.id}`,
                {
                    headers:{ Authorization: `GATHR ${token}` }
                });
                setPeople(response.data)
            } catch (err) {
                setErrorMessage(
                    err.response && err.response.data && typeof err.response.data.message === "string"
                        ? err.response.data.message
                        : "Unable to load this list."
                );
            }
        } else {
            navigate("/");
        }
    }
    useEffect(()=>{
        getFollowers();
    },[])
    if (errorMessage) {
        return (
            <div className="followersPage">
                <NavBar/>
                <div className="pageWrapper" role="alert">{errorMessage}</div>
            </div>
        );
    } else if (people){
        return(
            <div className="followersPage">
                <NavBar/>
                <div className="pageWrapper">
                    <div className="peopleWrapper">
                        <div className="peopleHeader">
                            <button type="button" className="back" aria-label="Go back" onClick={()=>navigate(-1)}>
                                <span className="material-symbols-outlined" aria-hidden="true">arrow_back</span>
                            </button>
                            {
                                props.type==="followers" ? 
                                <p>Followers</p>:
                                <p>Following</p>
                            }
                        </div>
                        <PeopleList people={people}/>
                    </div>

                </div>
            </div>
        )
    }else{
        return(
            <div className="followersPage">
                <p>Loading...</p>
            </div>
        )
    }
}