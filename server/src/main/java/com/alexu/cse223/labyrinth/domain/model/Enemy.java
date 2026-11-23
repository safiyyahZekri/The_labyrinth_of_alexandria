public package com.alexu.cse223.labyrinth.domain.model;

public class Enemy {

    private Position position;

    Enemy(Position position){
        this.position = position;
    }

    public Position getPosition(){
        return position;
    } 

    public void moveTo(Position p){
        this.position = p;
    }
    
}