// Shows each person's picture, username, and display name in a vertical list.
// Reusing the list keeps follower and following pages consistent.
import React from "react";
import { useNavigate } from "react-router-dom";
import './peopleList.css';

export default function PeopleList(props){
    const people = props.people;
    const navigate = useNavigate();
    return(
        <div className="people">
            {people.map((person)=>(
                <div className="person" key={person._id}>
                    <img src={person.profilePhoto} className="profilePhoto" alt=""/>
                    <div className="details">
                        <button type="button" className="username" onClick={()=>navigate(`/profile/${person.username}`)}>{person.username}</button>
                        <p className="displayName">{person.firstName+" "+person.lastName}</p>
                    </div>
                </div>
            ))}
        </div>
    )
}