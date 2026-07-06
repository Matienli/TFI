import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MemotestPage } from './memotest.page';

describe('MemotestPage', () => {
  let component: MemotestPage;
  let fixture: ComponentFixture<MemotestPage>;

  beforeEach(() => {
    fixture = TestBed.createComponent(MemotestPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
